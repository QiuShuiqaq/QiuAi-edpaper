"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { SyncOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import type {
  WorkspaceDraftSnapshot,
  WorkspaceRewriteInstruction,
  WorkspaceRewriteResponse,
  WritingParagraph,
} from "@/types/domain";

const actionLabels: Record<WorkspaceRewriteInstruction, string> = {
  rewrite: "重写",
  continue: "续写",
  shorten: "精简",
  expand: "扩展",
  "academic-style": "学术润色",
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function paragraphsToHtml(paragraphs: WritingParagraph[]) {
  return paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph.content)}</p>`)
    .join("");
}

type WorkspaceEditorProps = {
  title: string;
  paragraphs: WritingParagraph[];
  disabled?: boolean;
  onApplyAction: (
    instruction: WorkspaceRewriteInstruction,
    selection: string,
  ) => Promise<WorkspaceRewriteResponse>;
  onContentChange?: (draft: WorkspaceDraftSnapshot) => void;
};

export function WorkspaceEditor({
  title,
  paragraphs,
  disabled = false,
  onApplyAction,
  onContentChange,
}: WorkspaceEditorProps) {
  const [editorMessage, setEditorMessage] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState("");
  const [isApplyingAction, startActionTransition] = useTransition();
  const content = useMemo(() => paragraphsToHtml(paragraphs), [paragraphs]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit],
    content,
    editable: !disabled,
    editorProps: {
      attributes: {
        class:
          "workspace-editor min-h-[360px] rounded-[28px] bg-surface-strong px-8 py-8 text-lg leading-9 text-ink outline-none",
      },
    },
    onSelectionUpdate({ editor: currentEditor }) {
      const { from, to } = currentEditor.state.selection;
      setSelectedText(currentEditor.state.doc.textBetween(from, to, " ").trim());
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }

    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    editor.commands.setContent(content, { emitUpdate: false });
    setSelectedText("");
    setEditorMessage(null);

    onContentChange?.({
      title,
      html: editor.getHTML(),
      text: editor.getText(),
    });
  }, [content, editor, onContentChange, title]);

  useEffect(() => {
    if (!editor || !onContentChange) {
      return;
    }

    const emitDraft = () => {
      onContentChange({
        title,
        html: editor.getHTML(),
        text: editor.getText(),
      });
    };

    editor.on("update", emitDraft);

    return () => {
      editor.off("update", emitDraft);
    };
  }, [editor, onContentChange, title]);

  function applyAction(instruction: WorkspaceRewriteInstruction) {
    if (!editor) {
      return;
    }

    const { from, to } = editor.state.selection;
    const selection = editor.state.doc.textBetween(from, to, " ").trim();

    if (!selection) {
      setEditorMessage("请先在编辑器中选中一段内容，再使用 AI 操作。");
      return;
    }

    setEditorMessage(null);

    startActionTransition(async () => {
      try {
        const response = await onApplyAction(instruction, selection);

        if (instruction === "continue") {
          editor.chain().focus().insertContentAt(to, ` ${response.output}`).run();
        } else {
          editor.chain().focus().insertContentAt({ from, to }, response.output).run();
        }

        setSelectedText("");
        setEditorMessage(`已对当前选中内容执行“${actionLabels[instruction]}”。`);
      } catch (error) {
        setEditorMessage(
          error instanceof Error ? error.message : "当前选中内容的 AI 操作失败。",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        {(Object.keys(actionLabels) as WorkspaceRewriteInstruction[]).map(
          (instruction) => (
            <Button
              key={instruction}
              variant="secondary"
              onClick={() => applyAction(instruction)}
              disabled={disabled || isApplyingAction || !editor}
              icon={isApplyingAction ? <SyncOutlined spin /> : undefined}
            >
              {actionLabels[instruction]}
            </Button>
          ),
        )}
      </div>

      <div className="rounded-[32px] border border-line bg-surface">
        <EditorContent editor={editor} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-base">
        <p className="text-ink-soft">
          {selectedText
            ? `已选内容：${selectedText.slice(0, 120)}${selectedText.length > 120 ? "..." : ""}`
            : "选中一段内容后，可执行重写、续写、扩展、精简或学术润色。"}
        </p>
        {editorMessage ? (
          <p className="font-medium text-accent">{editorMessage}</p>
        ) : null}
      </div>
    </div>
  );
}
