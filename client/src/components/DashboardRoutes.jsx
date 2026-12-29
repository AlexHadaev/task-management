import {Navigate, Route, Routes} from "react-router-dom";
import {Dashboard} from "../pages/Dashboard.jsx";
import {Analytics} from "../pages/Analytics.jsx";

export const DashboardRoutes = () => {
    return (
        <Routes>
            <Route path="/" element={<Dashboard/>}/>
            <Route path="/analytics" element={<Analytics/>}/>
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    )
}