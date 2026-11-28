import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { store } from './store';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><Provider store={store}><BrowserRouter><HelmetProvider><App /></HelmetProvider></BrowserRouter></Provider></React.StrictMode>
);
