import type { PointerEvent } from 'react';

import Gradient from './gradient';

type StarProps = {
  size: number;
  primaryColor: string;
  secondaryColor: string;
  hoverColor?: string;
  hoverValue?: number | null;
  committedValue?: number;
  onPointerMove?: (event: PointerEvent<SVGSVGElement>) => void;
  onPointerDown?: (event: PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (event: PointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (event: PointerEvent<SVGSVGElement>) => void;
  isHalf: boolean;
  isRtl: boolean;
  onLostPointerCapture?: (event: PointerEvent<SVGSVGElement>) => void;
  index: number;
  value: number;
  idPrefix: string;
  halfId: string;
};

const StarSVG = ({
  size,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  index,
  value,
  isHalf,
  isRtl,
  onLostPointerCapture,
  primaryColor,
  secondaryColor,
  hoverColor,
  hoverValue = null,
  committedValue = value,
  idPrefix,
  halfId,
}: StarProps) => {
  const hoverGradientId = `${idPrefix}-hover-${index}`;
  const isPartial = isHalf && index > value && index - 1 < value;

  let computedFill: string;
  if (hoverColor && hoverValue !== null) {
    computedFill = `url(#${hoverGradientId})`;
  } else if (index <= value) {
    computedFill = primaryColor;
  } else if (isPartial) {
    computedFill = `url(#${halfId})`;
  } else {
    computedFill = secondaryColor;
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      style={{
        forcedColorAdjust: 'auto',
        width: 'var(--stars-rating-size)',
        transform: isRtl ? 'scaleX(-1)' : undefined,
      }}
      viewBox="0 0 306 306"
      xmlns="http://www.w3.org/2000/svg"
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
    >
      <Gradient
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        index={index}
        value={value}
        halfId={halfId}
        isPartial={isPartial}
        hoverColor={hoverColor}
        hoverValue={hoverValue}
        committedValue={committedValue}
        hoverGradientId={hoverGradientId}
      />
      <polygon
        fill={computedFill}
        points="153,230.775 247.35,299.625 211.65,187.425 306,121.125 191.25,121.125 153,6.375 114.75,121.125 0,121.125 94.35,187.425 58.65,299.625"
        pointerEvents="none"
      />
    </svg>
  );
};

export default StarSVG;
