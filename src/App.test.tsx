import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App home screen', () => {
  it('shows the DuckDeck name as the main heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeInTheDocument();
  });

  it('shows a disabled Start round button marked coming soon', () => {
    render(<App />);
    const start = screen.getByRole('button', { name: 'Start round' });
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription('Coming soon');
  });
});
