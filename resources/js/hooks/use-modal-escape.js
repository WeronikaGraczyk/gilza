import { useEffect, useRef } from "react";

const modalStack = new Map();

let nextModalId = 1;
let listenerAttached = false;

function handleModalEscape(event) {
    if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing
    ) {
        return;
    }

    const entries = Array.from(modalStack.entries());

    if (!entries.length) {
        return;
    }

    const [id, modal] = entries[entries.length - 1];

    event.preventDefault();
    event.stopPropagation();

    if (modal.canCloseRef.current) {
        modal.onCloseRef.current?.();
    }
}

function registerEscapeListener() {
    if (listenerAttached || typeof document === "undefined") {
        return;
    }

    document.addEventListener("keydown", handleModalEscape, true);
    listenerAttached = true;
}

function unregisterEscapeListener() {
    if (!listenerAttached || modalStack.size > 0) {
        return;
    }

    document.removeEventListener("keydown", handleModalEscape, true);
    listenerAttached = false;
}

export default function useModalEscape(
    isOpen,
    onClose,
    canClose = true
) {
    const onCloseRef = useRef(onClose);
    const canCloseRef = useRef(canClose);

    onCloseRef.current = onClose;
    canCloseRef.current = canClose;

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const id = nextModalId++;

        modalStack.set(id, {
            onCloseRef,
            canCloseRef,
        });

        registerEscapeListener();

        return () => {
            modalStack.delete(id);
            unregisterEscapeListener();
        };
    }, [isOpen]);
}