import React, { createContext } from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import { TaskStore } from './store/TaskStore.js';
import './styles.scss';

const store = new TaskStore();
export const Context = createContext(null);

createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <Context.Provider value={{store}}>
            <App/>
        </Context.Provider>
    </React.StrictMode>,
);