import {formatDuration} from '../../utils/utils.js';
import {observer} from 'mobx-react-lite';
import {useContext, useEffect, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {Context} from "../../main.jsx";
import './header.scss';

const Header = observer(() => {
    const {store, authStore} = useContext(Context);
    const navigate = useNavigate();
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        if (!store.activeTimer) return undefined;
        setNow(Date.now());
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [store.activeTimer?.id]);
    const activeTask = store.activeTimer?.task;
    const activeElapsed = store.activeTimer ? now - new Date(store.activeTimer.startedAt).getTime() : 0;

    return (
        <header className="topbar">
            <div className="header-container-left">
                <Link to="/" className="header-logo" aria-label="Перейти на главную страницу">
                    <div className="brand-mark">t</div>
                    <div className="brand-name">tempo<span>desk</span></div>
                </Link>
                <div className="topbar-note">Планируйте задачи. Берегите своё время.</div>
                {store.activeTimer && (
                    <div className="running-indicator">
                        <span className="live-dot"/>
                        <span className="running-title">{activeTask?.title || 'Таймер запущен'}</span>
                        <strong>{formatDuration(activeElapsed, true)}</strong>
                        <button className="stop-button" onClick={() => store.stopTimer()}
                                aria-label="Остановить таймер">■
                        </button>
                    </div>
                )}
            </div>

            {authStore.user && (
                <div className="header-container-right">
                    <div className="header-user-name" title={authStore.user.name}>
                        {authStore.user.name.trim().split(/\s+/)[0].slice(0, 1)}
                    </div>
                    <Link className="header-link" to="/access">Доступ к проектам</Link>
                    {authStore.user.role === 'admin' &&
                        <Link className="header-link" to="/admin/users">Пользователи</Link>}
                    <button className="logout-button" onClick={() => {
                        authStore.logout();
                        navigate('/login', {replace: true});
                    }}>Выйти
                    </button>
                </div>

            )}
        </header>
    );
});

export default Header;