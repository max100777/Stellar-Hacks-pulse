import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Providers } from "@/context/providers";
import { MOCK_MARKETS } from "@/data/mock-markets";
import { BettingPanel } from "@/components/betting/BettingPanel";
import { MarketCard } from "@/components/markets/MarketCard";

describe("UI Components", () => {
  it("renders MarketCard with YES/NO percentages and MOCK badge", () => {
    const market = MOCK_MARKETS[0];
    render(<MarketCard market={market} />);
    expect(screen.getByText(market.question)).toBeTruthy();
    expect(screen.getByText(`YES ${market.price.yesProbability}%`)).toBeTruthy();
    expect(screen.getByText(`NO ${market.price.noProbability}%`)).toBeTruthy();
    expect(screen.getByText("MOCK")).toBeTruthy();
  });

  it("renders BettingPanel and simulates order confirmation in mock mode", async () => {
    const market = MOCK_MARKETS[0];
    render(
      <Providers>
        <BettingPanel market={market} />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("Review YES Order")).toBeTruthy();
    });

    fireEvent.click(screen.getByText("Review YES Order"));
    expect(screen.getByText("Confirm Prediction Order")).toBeTruthy();

    fireEvent.click(screen.getByText("Simulate Order"));
    await waitFor(() => {
      expect(screen.getAllByText(/Simulated YES order/i).length).toBeGreaterThanOrEqual(1);
    });
  });
});
