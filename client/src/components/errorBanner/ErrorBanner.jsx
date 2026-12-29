import {observer} from 'mobx-react-lite';
import {useContext} from "react";
import {Context} from "../../main.jsx";

export const ErrorBanner = observer(() => {
    const {store} = useContext(Context);

    return store.error && (
        <div className="error-banner" role="alert">
            <span>{store.error}</span>
            <button onClick={store.clearError} aria-label="Закрыть сообщение">×</button>
        </div>
    );
});