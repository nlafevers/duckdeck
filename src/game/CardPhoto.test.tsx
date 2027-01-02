import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CardPhoto } from './CardPhoto';

it('shows only the cropped part of the photo, in its own proportions', () => {
  const crop = { x: 0.25, y: 0.5, width: 0.5, height: 0.25 };
  const onReady = vi.fn();
  render(
    <CardPhoto imageUrl="duck.jpg" crop={crop} alt="A duck" onReady={onReady} onSkip={vi.fn()} />,
  );

  const image = screen.getByAltText('A duck');
  expect(image).toHaveStyle({ width: '200%', height: '400%', left: '-50%', top: '-200%' });
  expect(onReady).not.toHaveBeenCalled();

  Object.defineProperties(image, { naturalWidth: { value: 1000 }, naturalHeight: { value: 800 } });
  fireEvent.load(image);
  expect(onReady).toHaveBeenCalledOnce();
  // 500 by 200 pixels of the original.
  expect(image.parentElement).toHaveStyle({ '--photo-ratio': '2.5' });
});
