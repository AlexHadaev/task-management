import { observer } from 'mobx-react-lite';

export const ErrorBanner = observer(({ store }) => {
  return (
      <div className="error-banner" role="alert">
          <span>{store.error}</span>
          <button onClick={store.clearError} aria-label="Закрыть сообщение">×</button>
      </div>
  );
});