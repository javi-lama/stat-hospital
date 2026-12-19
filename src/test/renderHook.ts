import { act, createElement, StrictMode, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';

// Minimal DOM container so React 19 hooks run under real StrictMode in Node without jsdom bloat.
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as Record<string, unknown>).window ??= globalThis;
(globalThis as Record<string, unknown>).HTMLIFrameElement ??= class {};

const makeNode = (tagName = 'DIV') => ({
    nodeType: 1,
    tagName,
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    style: {},
    appendChild() {},
    removeChild() {},
    insertBefore() {},
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    removeAttribute() {},
});

const makeContainer = () => ({
    ...makeNode('DIV'),
    ownerDocument: {
        ...makeNode('#document'),
        nodeType: 9,
        defaultView: globalThis,
        activeElement: null,
        createElement: makeNode,
        createTextNode: (nodeValue: string) => ({ nodeType: 3, nodeValue }),
    },
});

export interface RenderedHook<R, P> {
    readonly current: R;
    rerender: (nextProps: P) => Promise<void>;
    unmount: () => Promise<void>;
}

export async function renderHook<R, P = undefined>(
    useHook: (props: P) => R,
    initialProps?: P,
): Promise<RenderedHook<R, P>> {
    let latest!: R;
    let hasValue = false;
    const capture = (value: R) => {
        latest = value;
        hasValue = true;
    };
    function Probe({ hookProps, onValue }: { hookProps: P; onValue: (value: R) => void }) {
        const value = useHook(hookProps);
        useLayoutEffect(() => {
            onValue(value);
        });
        return null;
    }

    const root = createRoot(makeContainer() as unknown as Element);
    const render = async (props: P) => {
        await act(async () => {
            root.render(createElement(StrictMode, null, createElement(Probe, { hookProps: props, onValue: capture })));
        });
    };

    await render(initialProps as P);
    if (!hasValue) throw new Error('Hook did not render');

    return {
        get current() {
            return latest;
        },
        rerender: render,
        unmount: async () => {
            await act(async () => {
                root.unmount();
            });
        },
    };
}
