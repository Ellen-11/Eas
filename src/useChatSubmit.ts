import { useLayoutEffect, useRef, type ChangeEvent, type KeyboardEvent, type RefObject } from "react";

// Android keyboards may send a line-break input event without an Enter keydown.
export function useChatSubmit(
  field: RefObject<HTMLTextAreaElement | null>,
  write: (value: string) => void,
  post: (value: string) => void,
) {
  const multiline = useRef(false);
  function isBreak(e: InputEvent) {
    return !e.isComposing && !multiline.current && (
      e.inputType === "insertLineBreak" || e.inputType === "insertParagraph" ||
      (e.inputType === "insertText" && e.data === "\n")
    );
  }
  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    function beforeInput(e: Event) {
      if (!e.cancelable || !(e instanceof InputEvent) || !isBreak(e)) return;
      e.preventDefault();
      post((e.currentTarget as HTMLTextAreaElement).value);
    }
    area.addEventListener("beforeinput", beforeInput);
    return () => area.removeEventListener("beforeinput", beforeInput);
  });
  return {
    onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
      multiline.current = e.key === "Enter" && e.shiftKey;
      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      if (!e.repeat) post(e.currentTarget.value);
    },
    onKeyUp() { multiline.current = false; },
    onBlur() { multiline.current = false; },
    onChange(e: ChangeEvent<HTMLTextAreaElement>) {
      const { value, selectionStart } = e.currentTarget;
      // Some WebViews cannot cancel beforeinput. Remove only the inserted break.
      if (isBreak(e.nativeEvent as InputEvent) && value[selectionStart - 1] === "\n") {
        post(value.slice(0, selectionStart - 1) + value.slice(selectionStart));
      } else write(value);
    },
  };
}
