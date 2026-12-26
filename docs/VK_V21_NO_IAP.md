# VK candidate V2.1 — purchases disabled

26.12.2026. Independent branch from `91eda25a4559c1125769303168b5d85472b755e2` (owner-approved V2.1 map/layout). No merge, deployed release or SDK connection.

- Real-money purchases disabled by build policy, regardless of provider capabilities or configuration. The facade purchase/catalog/restore methods resolve unavailable/empty without SDK initialization, payment calls, or purchase pause. The direct shop entry and its lazy asset wrapper also guard the policy.
- Existing currency panels without paid plus-signs, earned coins, booster shop, daily/chest rewards, lives, wild/calm progress, rewarded-ad logic and existing purchase ledger data remain unchanged.
- Dormant paid art/product definitions are retained for earlier versions/future separate decisions; not accessible via normal or direct shop entry in this branch.
- index.html still loads only the offline adapter. No live SDK calls, ads, payments or publication are authorized/enabled by this branch.
- Historical refs found: `platform/vk-ok` (4f44006fd61a85b9c6f96846d7d19c648a8f7165) includes a VK Bridge adapter with purchases:false; `platform/gamepush` (83cc38e3c81838ca0c15ebd040cb7c943573dbd9). They are not merged or changed. Integrate and test the actual provider separately when authorized.
- Tests: platform facade (paid-capable stub blocked before and after init; catalog/restore calls zero, reward path works), royal-shop-gate (UI policy + direct popup guards), existing gameplay/economy/reward regression suite.

Remaining before VK release: select and authorize platform adapter, verify real rewarded callbacks and state in the target VK test container, device testing, media and final platform checks. This candidate is not a published VK app.
