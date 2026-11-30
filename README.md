# INSOLVENCY.AU — Day 1 Takeover, s443A Trading Control & Statutory Waterfall Suite

A unified **Offline-First Web Application + Multi-Tab Formula `.xlsx` & Statutory Notice Export Engine** engineered for Australian Insolvency Practitioners (Registered Liquidators, Voluntary Administrators, Receivers & Managers, and Small Business Restructuring Practitioners).

---

## Core Statutory & Financial Architecture (5 Pillars)

### 1. Day 1 Rapid Takeover & Australian Statutory Timeline Engine
- **State-Aware Business-Day Calendar (`NSW`, `VIC`, `QLD`, `WA`, `SA`, `TAS`, `ACT`, `NT`)**: Computes immovable deadlines under the *Corporations Act 2001 (Cth)* and *Insolvency Practice Rules (Corporations) 2016*, including the **s439A(5)(a)** extended 25-business-day convening rule for December/Easter appointments.
- **Section 443B 5-Business-Day Lease & Property Disclaimer Alarm**: Tracks leased premises and equipment against the strict 5-business-day cutoff to lodge **ASIC Form 509D** (*Notice Not to Exercise Property Rights*) and avoid personal liability under `s443A`/`s443B`.
- **Day 1 Hour-by-Hour Multi-Site Field Matrix**: Live progress tracking across *Banks & Cash Sweep*, *Premises, Locks & IT*, *Insurance & Risk*, *Utilities & Ransom Creditors*, *Employees & Payroll*, and *ASIC & Statutory Notices*.

### 2. Core Financial Tools (The Pre vs. Post Cut-Off & s443A PO System)
- **Straddle Accounts Payable Pro-Rata Splitter**: Mathematically splits utility, rent, IT hosting, and logistics invoices crossing the exact appointment hour (`YYYY-MM-DDTHH:mm`) into **Pre-Appointment Unsecured Claims** vs. **Post-Appointment s443A Trading Expenses**, with one-click posting into the POD and PO registers.
- **Accounts Receivable (Debtors) Cut-Off Classifier**: Separates Pre-Appointment Circulating Debtors (available for `s561` priority employee claims), Factored Debtors, and Post-Appointment Trading Receivables.
- **Post-Appointment Purchase Order (`ADM-PO`) & s443A Personal Liability Guardrail**: Sequential PO generator with tiered authority limits (*Manager up to $5,000*; *Appointee Partner >$5,000*), real-time tracking of `Committed vs. Invoiced vs. Paid` against Trust Cash Headroom, and one-click settlement into the ASIC Cashbook.
- **ASIC Form 5602 / 5603 Statutory R&P Cashbook & 13-Week Rolling Cashflow Forecast**.
- **Employee Entitlements Calculator (`s556(1)(e)/(g)/(h)`, `s556(1A)` Excluded Employee Caps & FEG)**: Automatically enforces the **$2,000** Wages/Super cap (`s556(1A)`), **$1,500** Leave cap (`s556(1B)`), and **$0** Redundancy cap (`s556(1C)`) on Excluded Employees (Directors, Spouses & Relatives), routing excess balances to Ordinary Unsecured Claims and computing **Fair Entitlements Guarantee (FEG Act 2012)** advances.

### 3. Stock, Inventory, WIP & PPSR / ROT Legal Validity Adjudicator
- **4-Bucket Stocktake & WIP Cost-to-Complete Analyzer**: Classifies floor inventory into *Unencumbered*, *ROT / PMSI Claimed*, *Third-Party Consignment*, and *Work-in-Progress (WIP)*.
- **Interactive PPSA 2009 & s588FL Corporations Act Legal Validity Checker**: Tests Retention of Title (ROT) and Fixed Asset PMSI claims against `s20 PPSA` (signed agreement), `s62(2)(b)` (inventory PMSI registered prior to possession), `s62(3)(b)` (equipment PMSI within 15 business days), `s588FL Corporations Act / s267 PPSA` (registered within 20 business days of agreement or >6 months prior to appointment), and `s164/165 PPSA` (exact 17-digit VIN match on serial-numbered motor vehicles). Defective security interests automatically vest in the company and flow into Free Circulating Assets.

### 4. Creditor Proof of Debt (POD) Adjudication, IPR 75-115 Voting & Day 1 Notice Pack
- **IPR 75-115 Dual Majority Poll Calculator**: Computes live creditor meeting polls requiring **>50% in Number** AND **>50% in Dollar Value**, flags split-majority deadlocks requiring the **Chairperson's Casting Vote (`IPR 75-115(3)`)**, and warns on **Section 600A** Related-Party vote influence.
- **Automated Day 1 Notice & Letter Mail-Merge**: Instant generation of formal notices to Banks (`s437A` Freeze & Sweep), Landlords (`s440B` Moratorium & `s443B` / Form 509D), Employees (`s556` & FEG), Trade Suppliers (`s443A` PO Protocol & ROT substantiation), and Creditors (First Circular, DIRRI & Notice of First Meeting).

### 5. Estimated Outcome Statement (EOS), s556/s561 Waterfall & Insolvent Trading Forensics
- **Section 556 & Section 561 Priority Waterfall Comparator**: Side-by-side comparison of *Immediate Liquidation* vs. *Trading-On / DOCA Proposal*, strictly separating **Non-Circulating Assets** from **Circulating Assets** so Priority Employee Entitlements step ahead of the AllPAAP Circulating Security Holder under **Section 561**.
- **Post-*Bryant v Badenoch* [2023] HCA 2 Unfair Preference (`s588FA`) Engine**: Compares standalone preference payments against continuing business relationship running accounts (`s588FA(3)`) using the High Court's post-*Badenoch* net reduction rule.
- ***ASIC v Plymin* (2003) 14-Factor Date of Insolvency Matrix (`s588G`)**.

---

## Running Locally

```bash
npm install
npm run dev
```
