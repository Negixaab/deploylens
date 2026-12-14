import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import RiskBadge from './components/RiskBadge.jsx';

describe('RiskBadge Display Rules (MASTER_PROMPT §1.5)', () => {
  it('renders complete score and gate explanation', () => {
    render(
      <RiskBadge
        rawScore={8}
        minimumLevel="Medium"
        effectiveLevel="Medium"
        isComplete={true}
        gateApplied={true}
        gateReasons={['failed tests']}
      />
    );
    expect(screen.getByText('8 / 100')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText(/Raised from Low because of failed tests/i)).toBeInTheDocument();
  });

  it('renders incomplete High with Incomplete badge', () => {
    render(
      <RiskBadge
        rawScore={40}
        minimumLevel="High"
        effectiveLevel="High"
        isComplete={false}
      />
    );
    expect(screen.getByText('At least 40 / 100')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Incomplete')).toBeInTheDocument();
  });

  it('renders incomplete Low/Medium as Insufficient evidence with Known minimum', () => {
    render(
      <RiskBadge
        rawScore={8}
        minimumLevel="Medium"
        effectiveLevel={null}
        isComplete={false}
      />
    );
    expect(screen.getByText('At least 8 / 100')).toBeInTheDocument();
    expect(screen.getByText('Insufficient evidence')).toBeInTheDocument();
    expect(screen.getByText('Known minimum: Medium')).toBeInTheDocument();
  });
});
