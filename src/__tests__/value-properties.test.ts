import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { createElement } from 'react';

import ReactStarsRating from '../lib';
import Gradient from '../lib/gradient';

const arbitraryNumber = fc.oneof(
  fc.double({ min: -50, max: 50, noNaN: false, noDefaultInfinity: false }),
  fc.constantFrom(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    -0,
    0,
  ),
);

describe('Property-based invariants', () => {
  test('normalizes arbitrary value, count, size and gap inputs into valid slider bounds', () => {
    fc.assert(
      fc.property(
        arbitraryNumber,
        fc.oneof(
          fc.double({ min: -10, max: 15, noNaN: false }),
          fc.constantFrom(
            Number.NaN,
            Number.POSITIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
          ),
        ),
        arbitraryNumber,
        arbitraryNumber,
        fc.boolean(),
        (value, count, size, starGap, isHalf) => {
          try {
            render(
              createElement(ReactStarsRating, {
                value,
                count,
                size,
                starGap,
                isHalf,
              }),
            );

            const slider = screen.getByRole('slider');
            const stars = slider.querySelectorAll('svg');
            const max = Number(slider.getAttribute('aria-valuemax'));
            const current = Number(slider.getAttribute('aria-valuenow'));
            const renderedWidth = Number(stars[0].getAttribute('width'));
            const gapCss = slider.style.getPropertyValue('--stars-rating-gap');
            const parsedGap = Number.parseFloat(gapCss);

            expect(Number.isInteger(max)).toBe(true);
            expect(max).toBeGreaterThanOrEqual(1);
            expect(stars).toHaveLength(max);
            expect(Number.isFinite(current)).toBe(true);
            expect(current).toBeGreaterThanOrEqual(0);
            expect(current).toBeLessThanOrEqual(max);
            if (!isHalf) {
              expect(Number.isInteger(current)).toBe(true);
            }
            expect(slider).toHaveAttribute(
              'aria-valuetext',
              `${current} of ${max}`,
            );
            expect(Number.isFinite(renderedWidth)).toBe(true);
            expect(renderedWidth).toBeGreaterThan(0);
            expect(stars[0]).toHaveAttribute('aria-hidden', 'true');
            expect(Number.isFinite(parsedGap)).toBe(true);
            expect(parsedGap).toBeGreaterThanOrEqual(0);
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: 50 },
    );
  });

  test('keyboard stepping respects bounds, direction and step grid without skipping', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.double({ min: 0, max: 10, noNaN: true, noDefaultInfinity: true }),
        fc.boolean(),
        fc.constantFrom<'ltr' | 'rtl'>('ltr', 'rtl'),
        fc.constantFrom(
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Home',
          'End',
        ),
        (count, rawValue, isHalf, dir, key) => {
          const step = isHalf ? 0.5 : 1;
          try {
            render(
              createElement(ReactStarsRating, {
                count,
                value: rawValue,
                isHalf,
                dir,
              }),
            );

            const slider = screen.getByRole('slider');
            const before = Number(slider.getAttribute('aria-valuenow'));

            fireEvent.keyDown(slider, { key });
            const after = Number(slider.getAttribute('aria-valuenow'));

            expect(Number.isFinite(after)).toBe(true);
            expect(after).toBeGreaterThanOrEqual(0);
            expect(after).toBeLessThanOrEqual(count);

            if (key === 'Home') {
              expect(after).toBe(0);
              return;
            }
            if (key === 'End') {
              expect(after).toBe(count);
              return;
            }

            const isIncreasing =
              key === 'ArrowUp' ||
              (key === 'ArrowRight' && dir === 'ltr') ||
              (key === 'ArrowLeft' && dir === 'rtl');

            if (isIncreasing) {
              expect(after).toBeGreaterThanOrEqual(before);
              expect(after - before).toBeLessThanOrEqual(step + 1e-9);
              if (before < count) {
                expect(Math.round(after / step) * step).toBeCloseTo(after, 6);
              }
            } else {
              expect(after).toBeLessThanOrEqual(before);
              expect(before - after).toBeLessThanOrEqual(step + 1e-9);
              if (before > 0) {
                expect(Math.round(after / step) * step).toBeCloseTo(after, 6);
              }
            }
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: 50 },
    );
  });

  test('gradient stop offsets stay bounded and monotonic across arbitrary hover states', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.double({ min: 0, max: 10, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 10, noNaN: true, noDefaultInfinity: true }),
        (index, committedValue, hoverValue) => {
          try {
            const { container } = render(
              createElement(
                'svg',
                null,
                createElement(Gradient, {
                  primaryColor: 'orange',
                  secondaryColor: 'grey',
                  hoverColor: 'cyan',
                  hoverValue,
                  committedValue,
                  hoverGradientId: `hover-${index}`,
                  halfId: 'half',
                  isPartial: false,
                  index,
                  value: hoverValue,
                }),
              ),
            );

            const offsets = [...container.querySelectorAll('stop')].map(
              (stop) => Number.parseFloat(stop.getAttribute('offset') ?? ''),
            );

            expect(offsets.length).toBeGreaterThanOrEqual(2);
            expect(offsets[0]).toBe(0);
            expect(offsets[offsets.length - 1]).toBe(100);
            for (let i = 0; i < offsets.length; i += 1) {
              expect(Number.isFinite(offsets[i])).toBe(true);
              expect(offsets[i]).toBeGreaterThanOrEqual(0);
              expect(offsets[i]).toBeLessThanOrEqual(100);
              if (i > 0) {
                expect(offsets[i]).toBeGreaterThanOrEqual(offsets[i - 1]);
              }
            }
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});
