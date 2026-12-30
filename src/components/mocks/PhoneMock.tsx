/** Wallet section device: rewards ledger and the convert flow. */
export function WalletLedgerMock() {
  return (
    <div className="phone2">
      <div className="notch"><span>9:41</span><span>GAMI WALLET</span></div>
      <div className="scr">
        <div className="ttl eyebrow">REWARDS · HISTORY</div>
        <div className="hist">
          <div><span>Card · coffee roasters</span><b className="plus">+42 XP</b></div>
          <div><span>Quest · 5-day streak</span><b className="plus">+250 XP</b></div>
          <div><span>Convert · 4,000 XP</span><b className="tok">+38.1 GAMI</b></div>
          <div><span>Reward · merchant bonus</span><b className="plus">+6.50 USDC</b></div>
          <div><span>Refund · reversed</span><b style={{ color: '#ef4444' }}>−18 XP</b></div>
        </div>
        <div className="cv">
          <div className="r"><span>CONVERT</span><b>4,000 XP</b></div>
          <div className="big">38.1 GAMI</div>
          <div className="r"><span>RATE</span><b>0.00952 GAMI / XP</b></div>
          <div className="r"><span>MINIMUM</span><b>1,000 XP</b></div>
        </div>
        <div className="pbtn">Confirm · gasless</div>
      </div>
    </div>
  );
}
