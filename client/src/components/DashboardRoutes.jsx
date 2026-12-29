import {Navigate, Route, Routes} from "react-router-dom";
import {Dashboard} from "../pages/Dashboard.jsx";
import {Analytics} from "../pages/Analytics.jsx";
import {Login} from "../pages/Login.jsx";
import {Register} from "../pages/Register.jsx";

export const DashboardRoutes = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login/>}/>
            <Route path="/register" element={<Register/>}/>
            <Route path="/" element={<Dashboard/>}/>
            <Route path="/analytics" element={<Analytics/>}/>
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    )
}