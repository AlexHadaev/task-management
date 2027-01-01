import {useContext, useEffect} from "react";
import {Navigate, Route, Routes} from "react-router-dom";
import {observer} from "mobx-react-lite";
import {ProtectedRoute} from "./ProtectedRoute.jsx";
import {PublicRoute} from "./PublicRoute.jsx";
import {Dashboard} from "../pages/Dashboard.jsx";
import {Analytics} from "../pages/Analytics.jsx";
import {Login} from "../pages/Login.jsx";
import {Register} from "../pages/Register.jsx";
import {AccessManagement} from "../pages/AccessManagement.jsx";
import {AdminUsers} from "../pages/AdminUsers.jsx";
import {ActivateEmail} from "../pages/ActivateEmail.jsx";
import {Context} from "../main.jsx";

export const DashboardRoutes = observer(() => {
    const {authStore} = useContext(Context);
    useEffect(() => { authStore.initialize(); }, []);

    return (
        <Routes>
            <Route path="/" element={<PublicRoute/>}>
                <Route path="/login" element={<Login/>}/>
                <Route path="/register" element={<Register/>}/>
            </Route>
            <Route path="/activate" element={<ActivateEmail/>}/>
            <Route path="/" element={<ProtectedRoute/>}>
                <Route index element={<Dashboard/>}/>
                <Route path="/analytics" element={<Analytics/>}/>
                <Route path="/access" element={<AccessManagement/>}/>
                <Route path="/admin/users" element={<AdminUsers/>}/>
            </Route>

            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    )
});