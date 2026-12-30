import {useContext, useEffect, useMemo, useState} from "react";
import { observer } from 'mobx-react-lite';
import {formatPeriod, getPeriodRange} from "../utils/datePeriods.js";
import {DetailedAnalytics} from "../components/detailedAnalytics/DetailedAnalytics.jsx";
import {Context} from "../main.jsx";
import { useSearchParams } from 'react-router-dom';

export const Analytics = observer(() => {
    const {store, authStore} = useContext(Context);
    const [searchParams] = useSearchParams();
    const userParam = searchParams.get('userId');
    const userParamId = userParam && /^\d+$/.test(userParam) ? Number(userParam) : null;
    const requestedUserId = Number.isSafeInteger(userParamId) && userParamId > 0 ? userParamId : null;
    const selectedUserId = authStore.user?.role === 'admin' || requestedUserId === authStore.user?.id
        ? requestedUserId
        : null;
    const [periodType, setPeriodType] = useState('week');
    const [periodOffset, setPeriodOffset] = useState(0);
    const [now, setNow] = useState(Date.now());

    const reportRange = useMemo(() => getPeriodRange(periodType, periodOffset), [periodType, periodOffset]);
    const periodLabel = formatPeriod(periodType, reportRange);


    useEffect(() => { store.loadWorkspace(); }, []);

    useEffect(() => {
        store.loadReport(reportRange.from, reportRange.to, 'all', selectedUserId);
        const refresh = setInterval(() =>
            store.loadReport(reportRange.from, reportRange.to, 'all', selectedUserId), 60000);
        return () => clearInterval(refresh);
    }, [reportRange.from, reportRange.to, selectedUserId]);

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