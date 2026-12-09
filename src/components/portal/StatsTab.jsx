import React, { useState, useMemo } from 'react';
import { useForgeLedgerContext } from '../../context/ForgeContext';
import {
  buildBreakdownChartsData,
  buildSpendingBreakdownData
} from '../../utils/pricing';
import SevenDayChart from './dashboard/SevenDayChart';
import BreakdownCharts from './dashboard/BreakdownCharts';

export default function StatsTab() {
  const { sales, purchases, catalogItems, resolvedMaterials } = useForgeLedgerContext();
  const [pieMetricMode, setPieMetricMode] = useState('revenue');

  const breakdownChartsData = useMemo(
    () => buildBreakdownChartsData(sales, catalogItems, pieMetricMode),
    [sales, catalogItems, pieMetricMode]
  );

  const spendingChartsData = useMemo(
    () => buildSpendingBreakdownData(purchases, resolvedMaterials),
    [purchases, resolvedMaterials]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <SevenDayChart sales={sales} purchases={purchases} />
      <BreakdownCharts
        metricMode={pieMetricMode}
        onChangeMetricMode={setPieMetricMode}
        data={breakdownChartsData}
        spendingData={spendingChartsData}
      />
    </div>
  );
}
