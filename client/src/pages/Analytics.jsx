import {useContext, useEffect, useMemo, useState} from "react";
import { observer } from 'mobx-react-lite';
import {formatPeriod, getPeriodRange} from "../utils/datePeriods.js";
import {DetailedAnalytics} from "../components/detailedAnalytics/DetailedAnalytics.jsx";
import {Context} from "../main.jsx";

export const Analytics = observer(() => {
    const {store} = useContext(Context);
    const [periodType, setPeriodType] = useState('week');
    const [periodOffset, setPeriodOffset] = useState(0);
    const [now, setNow] = useState(Date.now());

    const reportRange = useMemo(() => getPeriodRange(periodType, periodOffset), [periodType, periodOffset]);
    const periodLabel = formatPeriod(periodType, reportRange);


    useEffect(() => { store.loadWorkspace(); }, []);

    useEffect(() => {
        store.loadReport(reportRange.from, reportRange.to);
        const refresh = setInterval(() => store.loadReport(reportRange.from, reportRange.to), 60000);
        return () => clearInterval(refresh);
    }, [reportRange.from, reportRange.to]);

    useEffect(() => {
        if (!store.activeTimer) return undefined;
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [store.activeTimer?.id]);
    return (
        <main className="analytics-page">
            <DetailedAnalytics
                store={store}
                periodType={periodType}
                setPeriodType={setPeriodType}
                setPeriodOffset={setPeriodOffset}
                periodLabel={periodLabel}
            />
        </main>
    )
})