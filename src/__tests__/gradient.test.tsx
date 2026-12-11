import { render } from '@testing-library/react';

import Gradient from '../lib/gradient';

const props = {
  primaryColor: 'orange',
  secondaryColor: 'grey',
  halfId: 'half',
};

describe('Gradient', () => {
  test('renders nothing when the star is not partial and not hovered', () => {
    const { container } = render(
      <svg>
        <Gradient {...props} index={1} value={2} isPartial={false} />
      </svg>,
    );

    expect(container.querySelector('defs')).toBeNull();
  });

  test('splits the half gradient at the fractional part of the value', () => {
    const { container } = render(
      <svg>
        <Gradient {...props} index={4} value={3.4} isPartial />
      </svg>,
    );

    const half = container.querySelector('#half')!;
    const [primaryStop, secondaryStop] = half.querySelectorAll('stop');

    // 3.4 fills 40% of the star it lands on.
    expect(primaryStop).toHaveAttribute('offset', '40%');
    expect(primaryStop).toHaveAttribute('stop-color', props.primaryColor);
    expect(secondaryStop).toHaveAttribute('offset', '40%');
    expect(secondaryStop).toHaveAttribute('stop-color', props.secondaryColor);
  });

  test('renders a hover gradient when hoverColor and hoverValue are active', () => {
    const { container } = render(
      <svg>
        <Gradient
          {...props}
          index={2}
          value={1.5}
          isPartial
          committedValue={3}
          hoverColor="cyan"
          hoverValue={1.5}
          hoverGradientId="star-hover-2"
        />
      </svg>,
    );

    const hover = container.querySelector('#star-hover-2')!;
    const colors = [...hover.querySelectorAll('stop')].map((stop) =>
      stop.getAttribute('stop-color'),
    );
    expect(colors).toEqual(['cyan', 'cyan', 'orange', 'orange']);
  });
});
