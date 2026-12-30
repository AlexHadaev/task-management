import {observer} from "mobx-react-lite";
import {useContext} from "react";
import {Context} from "../main.jsx";
import {Navigate, Outlet} from "react-router-dom";

export const PublicRoute = observer(() => {
    const {authStore} = useContext(Context);
    return authStore.isReady && authStore.user ? <Navigate to="/" replace/> : <Outlet/>;
});