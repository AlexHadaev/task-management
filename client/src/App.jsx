import Header from './components/header/Header.jsx';
import {ErrorBanner} from "./components/errorBanner/ErrorBanner.jsx";
import {Footer} from "./components/footer/Footer.jsx";
import {DashboardRoutes} from "./components/DashboardRoutes.jsx";
import {BrowserRouter} from 'react-router-dom';

function App() {
    return (
        <BrowserRouter>
            <div className="app-shell">
                <Header/>
                <ErrorBanner/>
                <DashboardRoutes/>
                <Footer/>
            </div>
        </BrowserRouter>
    );
}

export default App;