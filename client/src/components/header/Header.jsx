import { formatDuration } from '../../utils/utils.js';
import { observer } from 'mobx-react-lite';
import {useContext, useEffect, useState} from "react";
import {useNavigate} from "react-router-dom";
import {Context} from "../../main.jsx";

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
          <div className="brand-mark">t</div>
          <div className="brand-name">tempo<span>desk</span></div>
          <div className="topbar-note">Планируйте задачи. Берегите своё время.</div>
          {store.activeTimer && (
              <div className="running-indicator">
                  <span className="live-dot" />
                  <span className="running-title">{activeTask?.title || 'Таймер запущен'}</span>
                  <strong>{formatDuration(activeElapsed, true)}</strong>
                  <button className="stop-button" onClick={() => store.stopTimer()} aria-label="Остановить таймер">■</button>
              </div>
          )}
          {authStore.user && (
              <button className="logout-button" onClick={() => {
                  authStore.logout();
                  navigate('/login', {replace: true});
              }}>Выйти</button>
          )}
      </header>
    );
});

export default Header;