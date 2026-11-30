import React, { useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  Plus,
  Scale,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  Engagement,
  FixedAssetItem,
  StockBucket,
  StockItem,
} from '../types/insolvency';
import {
  adjudicateFixedAssetPpsr,
  adjudicateStockItem,
} from '../utils/statutoryEngine';

interface Props {
  engagement: Engagement;
  onUpdateEngagement: (updated: Engagement) => void;
}

export const Pillar3StockAssetsPpsr: React.FC<Props> = ({
  engagement,
  onUpdateEngagement,
}) => {
  const [newSku, setNewSku] = useState('');
  const [newStockDesc, setNewStockDesc] = useState('');
  const [newBucket, setNewBucket] = useState<StockBucket>('ROT_PMSI_CLAIMED');
  const [newRealizable, setNewRealizable] = useState('45000');
  const [newRotSupplier, setNewRotSupplier] = useState('');
  const [newPpsrReg, setNewPpsrReg] = useState('202610120088412');
  const [newUnpaidInv, setNewUnpaidInv] = useState('38000');

  const handleToggleStockRotTest = (
    stockId: string,
    field:
      | 'rotSignedAgreementPriorToSupply'
      | 'rotPpsrRegisteredBeforeDeliveryS62'
      | 'rotPpsrRegisteredWithin20BusDaysS588FL'
      | 'rotGoodsIdentifiableToUnpaidInvoices'
      | 'rotGoodsNotCommingledIntoManufacturing'
  ) => {
    const updated = engagement.stockItems.map((st) =>
      st.id === stockId ? { ...st, [field]: !st[field] } : st
    );
    onUpdateEngagement({ ...engagement, stockItems: updated });
  };

  const handleAddStockItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newStockDesc.trim()) return;
    const val = Math.max(0, Number(newRealizable) || 0);
    const unpaid = Math.max(0, Number(newUnpaidInv) || 0);
    const item: StockItem = {
      id: `stk-${Date.now()}`,
      sku: newSku.trim(),
      description: newStockDesc.trim(),
      siteLocation: 'Wetherill Park NSW',
      quantity: 1,
      unitCost: val,
      bookValue: val,
      estimatedRealizableValue: val,
      bucket: newBucket,
      wipCostToComplete: newBucket === 'WIP' ? 10000 : 0,
      wipFinishedSaleValue: newBucket === 'WIP' ? val + 25000 : 0,
      supplierClaimingRot:
        newBucket === 'ROT_PMSI_CLAIMED' ? newRotSupplier || 'Claimant Supplier Pty Ltd' : undefined,
      ppsrRegistrationNumber:
        newBucket === 'ROT_PMSI_CLAIMED' ? newPpsrReg : undefined,
      unpaidInvoiceAmount: newBucket === 'ROT_PMSI_CLAIMED' ? unpaid : 0,
      rotSignedAgreementPriorToSupply: true,
      rotPpsrRegisteredBeforeDeliveryS62: true,
      rotPpsrRegisteredWithin20BusDaysS588FL: true,
      rotGoodsIdentifiableToUnpaidInvoices: true,
      rotGoodsNotCommingledIntoManufacturing: true,
      adjudicationOverride: 'AUTO',
      inspectionNotes: 'Added during Day 1 physical floor stocktake.',
    };
    onUpdateEngagement({
      ...engagement,
      stockItems: [item, ...engagement.stockItems],
    });
    setNewSku('');
    setNewStockDesc('');
  };

  const handleToggleFixedAssetFlag = (
    assetId: string,
    field:
      | 'ppsrRegisteredWithin20BusDaysS588FL'
      | 'ppsrWithin15BusDaysForPmsiS62'
      | 'ppsrSerialVinExactMatchS164'
      | 'insuredOnIpOpenCover'
  ) => {
    const updated = engagement.fixedAssets.map((fa) =>
      fa.id === assetId ? { ...fa, [field]: !fa[field] } : fa
    );
    onUpdateEngagement({ ...engagement, fixedAssets: updated });
  };

  const totalFreeCirculatingStock = engagement.stockItems.reduce(
    (acc, st) => acc + adjudicateStockItem(st).freeCirculatingValueForEstate,
    0
  );
  const totalVestedRotUnsecuredClaims = engagement.stockItems.reduce(
    (acc, st) => acc + adjudicateStockItem(st).unsecuredCreditorClaimGenerated,
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* PART A: 4-BUCKET STOCKTAKE, WIP & PPSR ROT ADJUDICATOR */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Boxes size={17} />
              4-Bucket Stocktake, WIP Cost-to-Complete & PPSA s62 / s588FL Retention of Title (ROT) Adjudicator
            </h2>
            <p className="panel-subtitle">
              Click any PPSA / s588FL legal test checkbox on ROT-claimed inventory to verify perfection. Failed ROT claims automatically vest in the company under s267 PPSA / s588FL Corporations Act and flow into Free Circulating Assets.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-success">
              Free Estate Stock/WIP Realisation: ${totalFreeCirculatingStock.toLocaleString()}
            </span>
            <span className="badge badge-danger">
              Rejected ROT &rarr; Unsecured Claims: ${totalVestedRotUnsecuredClaims.toLocaleString()}
            </span>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <form
            onSubmit={handleAddStockItem}
            className="form-grid"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              alignItems: 'end',
            }}
          >
            <div className="form-field">
              <label htmlFor="stk-sku">SKU & Stock Description</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="stk-sku"
                  className="input"
                  style={{ width: '35%' }}
                  placeholder="SKU-001"
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                />
                <input
                  className="input"
                  style={{ width: '65%' }}
                  placeholder="Inventory description..."
                  value={newStockDesc}
                  onChange={(e) => setNewStockDesc(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="stk-bucket">Day 1 Inventory Bucket</label>
              <select
                id="stk-bucket"
                className="select"
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as StockBucket)}
              >
                <option value="UNENCUMBERED">1. Unencumbered (Company-Owned)</option>
                <option value="ROT_PMSI_CLAIMED">2. ROT / PPSR PMSI Claimed by Supplier</option>
                <option value="CONSIGNMENT_3RD_PARTY">3. Third-Party Consignment / Bailment</option>
                <option value="WIP">4. Work-in-Progress (WIP Cost-to-Complete)</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="stk-sup">ROT Claimant & 15-Digit PPSR #</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="stk-sup"
                  className="input"
                  style={{ width: '55%' }}
                  placeholder="Supplier Name"
                  value={newRotSupplier}
                  onChange={(e) => setNewRotSupplier(e.target.value)}
                />
                <input
                  className="input"
                  style={{ width: '45%' }}
                  placeholder="PPSR Reg #"
                  value={newPpsrReg}
                  onChange={(e) => setNewPpsrReg(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="stk-val">Realizable ($) & Unpaid Inv ($)</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="stk-val"
                  type="number"
                  className="input"
                  style={{ width: '40%' }}
                  value={newRealizable}
                  onChange={(e) => setNewRealizable(e.target.value)}
                />
                <input
                  type="number"
                  className="input"
                  style={{ width: '40%' }}
                  value={newUnpaidInv}
                  onChange={(e) => setNewUnpaidInv(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Log
                </button>
              </div>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU & Description</th>
                  <th>Day 1 Bucket</th>
                  <th className="num">Book vs Realizable ($)</th>
                  <th>PPSA 2009 & s588FL Interactive Legal Tests (Click Checkboxes)</th>
                  <th>Legal Adjudication Verdict</th>
                  <th className="num">Free Estate Value ($)</th>
                </tr>
              </thead>
              <tbody>
                {engagement.stockItems.map((st) => {
                  const verdict = adjudicateStockItem(st);
                  return (
                    <tr key={st.id}>
                      <td>
                        <div className="tabular-nums" style={{ fontWeight: 700 }}>
                          {st.sku}
                        </div>
                        <div style={{ fontWeight: 600 }}>{st.description}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          Site: {st.siteLocation} (Qty: {st.quantity})
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            st.bucket === 'UNENCUMBERED'
                              ? 'badge-success'
                              : st.bucket === 'ROT_PMSI_CLAIMED'
                              ? 'badge-post'
                              : st.bucket === 'WIP'
                              ? 'badge-info'
                              : 'badge-pre'
                          }`}
                        >
                          {st.bucket}
                        </span>
                        {st.supplierClaimingRot && (
                          <div style={{ fontSize: '11.5px', marginTop: '4px', fontWeight: 600 }}>
                            {st.supplierClaimingRot}
                          </div>
                        )}
                        {st.ppsrRegistrationNumber && (
                          <div className="tabular-nums" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            PPSR #{st.ppsrRegistrationNumber}
                          </div>
                        )}
                      </td>
                      <td className="num">
                        <div>Book: ${st.bookValue.toLocaleString()}</div>
                        <div style={{ fontWeight: 700 }}>
                          Realizable: ${st.estimatedRealizableValue.toLocaleString()}
                        </div>
                        {st.unpaidInvoiceAmount > 0 && (
                          <div style={{ color: 'var(--status-danger-text)', fontSize: '11.5px' }}>
                            Unpaid Inv: ${st.unpaidInvoiceAmount.toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td>
                        {st.bucket === 'ROT_PMSI_CLAIMED' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11.5px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={st.rotSignedAgreementPriorToSupply}
                                onChange={() =>
                                  handleToggleStockRotTest(
                                    st.id,
                                    'rotSignedAgreementPriorToSupply'
                                  )
                                }
                              />
                              Signed ROT Agreement prior to supply (s20 PPSA)
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={st.rotPpsrRegisteredBeforeDeliveryS62}
                                onChange={() =>
                                  handleToggleStockRotTest(
                                    st.id,
                                    'rotPpsrRegisteredBeforeDeliveryS62'
                                  )
                                }
                              />
                              PMSI registered prior to inventory possession (s62(2)(b) PPSA)
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={st.rotPpsrRegisteredWithin20BusDaysS588FL}
                                onChange={() =>
                                  handleToggleStockRotTest(
                                    st.id,
                                    'rotPpsrRegisteredWithin20BusDaysS588FL'
                                  )
                                }
                              />
                              Registered &le;20 Bus. Days of agreement (s588FL Vesting Rule)
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={st.rotGoodsIdentifiableToUnpaidInvoices}
                                onChange={() =>
                                  handleToggleStockRotTest(
                                    st.id,
                                    'rotGoodsIdentifiableToUnpaidInvoices'
                                  )
                                }
                              />
                              Batch/Serial matched to unpaid invoices &amp; not commingled
                            </label>
                          </div>
                        ) : st.bucket === 'WIP' ? (
                          <div style={{ fontSize: '12px' }}>
                            <div>
                              Post-Appt Cost to Complete:{' '}
                              <strong className="tabular-nums">
                                ${st.wipCostToComplete.toLocaleString()}
                              </strong>
                            </div>
                            <div>
                              Contracted Finished Value:{' '}
                              <strong className="tabular-nums">
                                ${st.wipFinishedSaleValue.toLocaleString()}
                              </strong>
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {st.inspectionNotes}
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            verdict.verdictCode === 'INVALID_ROT_VESTED_IN_COMPANY'
                              ? 'badge-danger'
                              : verdict.verdictCode === 'VALID_PMSI_ROT_ENCUMBERED'
                              ? 'badge-post'
                              : 'badge-success'
                          }`}
                        >
                          {verdict.verdictCode === 'INVALID_ROT_VESTED_IN_COMPANY' && (
                            <XCircle size={12} />
                          )}
                          {verdict.verdictCode === 'UNENCUMBERED_COMPANY_STOCK' && (
                            <CheckCircle2 size={12} />
                          )}
                          {verdict.verdictCode}
                        </span>
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            marginTop: '4px',
                            maxWidth: '340px',
                          }}
                        >
                          {verdict.legalReasoning}
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, fontSize: '13.5px' }}>
                        ${verdict.freeCirculatingValueForEstate.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART B: FIXED ASSET REGISTER, PPSR PMSI / s164 VIN DEFECT CHECK & INSURANCE */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Truck size={17} />
              Fixed Asset Register, PPSR Encumbrance / s164 Motor Vehicle VIN Defect Checker & Open-Cover Insurance
            </h2>
            <p className="panel-subtitle">
              Tests each asset's PPSR registration for s588FL 20-business-day vesting, s62(3)(b) 15-business-day Equipment PMSI super-priority, and s164/165 PPSA Motor Vehicle 17-digit VIN accuracy.
            </p>
          </div>
        </div>
        <div className="panel-body">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Asset Tag & Description</th>
                  <th>Serial / 17-Digit VIN</th>
                  <th className="num">Book / Forced / Going-Concern ($)</th>
                  <th>PPSR Security Holder & Debt</th>
                  <th>Interactive PPSA Validity Checks</th>
                  <th className="num">Net Equity (Forced Sale)</th>
                  <th>Day 1 Open-Cover Insurance</th>
                </tr>
              </thead>
              <tbody>
                {engagement.fixedAssets.map((fa: FixedAssetItem) => {
                  const verdict = adjudicateFixedAssetPpsr(fa);
                  return (
                    <tr key={fa.id}>
                      <td>
                        <div className="tabular-nums" style={{ fontWeight: 700 }}>
                          {fa.assetTag}
                        </div>
                        <div style={{ fontWeight: 600 }}>{fa.description}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {fa.category} — {fa.siteLocation}
                        </div>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>
                        {fa.serialOrVin}
                      </td>
                      <td className="num">
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          Book: ${fa.bookValue.toLocaleString()}
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          Auction: ${fa.forcedSaleAuctionValue.toLocaleString()}
                        </div>
                        <div style={{ color: 'var(--status-info-text)', fontWeight: 600 }}>
                          Going Concern: ${fa.goingConcernValue.toLocaleString()}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{fa.financierName}</div>
                        {fa.ppsrRegistrationNumber !== '-' && (
                          <div className="tabular-nums" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            PPSR #{fa.ppsrRegistrationNumber}
                          </div>
                        )}
                        <div className="tabular-nums" style={{ fontWeight: 700, marginTop: '2px' }}>
                          Debt: ${fa.amountOwingToFinancier.toLocaleString()}
                        </div>
                      </td>
                      <td>
                        {fa.securityType !== 'UNENCUMBERED' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11.5px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={fa.ppsrRegisteredWithin20BusDaysS588FL}
                                onChange={() =>
                                  handleToggleFixedAssetFlag(
                                    fa.id,
                                    'ppsrRegisteredWithin20BusDaysS588FL'
                                  )
                                }
                              />
                              s588FL (&le;20 Bus. Days of agreement)
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={fa.ppsrWithin15BusDaysForPmsiS62}
                                onChange={() =>
                                  handleToggleFixedAssetFlag(
                                    fa.id,
                                    'ppsrWithin15BusDaysForPmsiS62'
                                  )
                                }
                              />
                              s62(3)(b) (&le;15 Bus. Days Equipment PMSI)
                            </label>
                            {fa.category === 'Motor Vehicle (Serial/VIN Required)' && (
                              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={fa.ppsrSerialVinExactMatchS164}
                                  onChange={() =>
                                    handleToggleFixedAssetFlag(
                                      fa.id,
                                      'ppsrSerialVinExactMatchS164'
                                    )
                                  }
                                />
                                s164/165 Exact 17-Digit VIN Match on PPSR
                              </label>
                            )}
                          </div>
                        ) : (
                          <span className="badge badge-success">Unencumbered Asset</span>
                        )}
                      </td>
                      <td className="num">
                        <div
                          style={{
                            fontWeight: 700,
                            color:
                              verdict.netEquityForcedSale >= 0
                                ? 'var(--status-success-text)'
                                : 'var(--status-danger-text)',
                          }}
                        >
                          {verdict.netEquityForcedSale >= 0
                            ? `+$${verdict.netEquityForcedSale.toLocaleString()}`
                            : `-$${Math.abs(verdict.netEquityForcedSale).toLocaleString()}`}
                        </div>
                        <span
                          className={`badge ${
                            verdict.recommendation === 'VESTED_FREE_ASSET'
                              ? 'badge-danger'
                              : verdict.recommendation === 'SELL_FOR_EQUITY'
                              ? 'badge-success'
                              : 'badge-post'
                          }`}
                          style={{ marginTop: '4px' }}
                        >
                          <Scale size={11} /> {verdict.recommendation}
                        </span>
                        {verdict.defectReason && (
                          <div
                            style={{
                              fontSize: '11px',
                              color: 'var(--status-danger-text)',
                              marginTop: '4px',
                              maxWidth: '230px',
                              textAlign: 'right',
                            }}
                          >
                            {verdict.defectReason}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFixedAssetFlag(fa.id, 'insuredOnIpOpenCover')
                          }
                          className={`badge ${
                            fa.insuredOnIpOpenCover ? 'badge-success' : 'badge-danger'
                          }`}
                          style={{ border: 'none', cursor: 'pointer', padding: '5px 9px' }}
                        >
                          <ShieldCheck size={12} />
                          {fa.insuredOnIpOpenCover
                            ? `COVERED (${fa.insurancePolicyRef})`
                            : 'UNINSURED — CLICK TO BIND'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
