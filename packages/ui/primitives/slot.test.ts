import { createElement, createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';

import { composeHandlers, mergeProps, Slot } from './slot';

describe('composeHandlers', () => {
  it('runs the child handler first, then the slot handler, with the same event', () => {
    const calls: Array<string> = [];
    const handler = composeHandlers(
      (event: string) => {
        calls.push(`child ${event}`);
      },
      (event: string) => {
        calls.push(`slot ${event}`);
      },
    );

    handler('click');

    expect(calls).toEqual(['child click', 'slot click']);
  });
});

describe('mergeProps', () => {
  it('keeps the slot handler when the child passes the prop as undefined', () => {
    const onClick = vi.fn();
    const merged = mergeProps({ onClick }, { onClick: undefined });

    expect(merged.onClick).toBe(onClick);
  });

  it('joins class names, merges styles with the child winning, and lets other child props override', () => {
    const merged = mergeProps(
      {
        className: 'slot',
        style: {
          color: 'red',
          margin: 1,
        },
        id: 'slot-id',
        'aria-invalid': true,
      },
      {
        className: 'child',
        style: {
          color: 'blue',
        },
        id: 'child-id',
      },
    );

    expect(merged).toEqual({
      className: 'slot child',
      style: {
        color: 'blue',
        margin: 1,
      },
      id: 'child-id',
      'aria-invalid': true,
    });
  });
});

describe('Slot', () => {
  it('renders the child element with the slot props merged in', () => {
    const markup = renderToStaticMarkup(
      createElement(
        Slot,
        {
          'aria-describedby': 'hint',
          className: 'trigger',
        },
        createElement(
          'a',
          {
            className: 'link',
            href: '/x',
          },
          'Go',
        ),
      ),
    );

    expect(markup).toBe('<a class="trigger link" href="/x" aria-describedby="hint">Go</a>');
  });

  it('renders nothing when given text instead of an element', () => {
    const ref = createRef<HTMLElement>();

    expect(renderToStaticMarkup(createElement(Slot, { ref }, 'plain text'))).toBe('');
  });
});
