import {observer} from "mobx-react-lite";
import {useContext} from "react";
import {Context} from "../main.jsx";
import {Navigate, Outlet} from "react-router-dom";

export const ProtectedRoute = observer(() => {
    const {authStore} = useContext(Context);
    if (!authStore.isReady) return <main className="auth-page">Проверяем сессию…</main>;
    return authStore.user ? <Outlet/> : <Navigate to="/login" replace/>;
});