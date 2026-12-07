
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../css/app.css';

function App() {
    return (
        <div style={{
            minHeight: '100vh',
            background: '#f5f6fa',
            fontFamily: 'Arial, sans-serif',
            padding: '40px'
        }}>
            <h1 style={{ color: '#202938' }}>Gilza</h1>
            <p style={{ color: '#64748b' }}>
                System obsługi zawodów strzeleckich
            </p>

            <div style={{
                background: '#ffffff',
                padding: '24px',
                borderRadius: '12px',
                maxWidth: '600px',
                boxShadow: '0 2px 12px rgba(0,0,0,0.05)'
            }}>
                <h2>Witamy w Gilzie!</h2>
                <p>Środowisko aplikacji zostało uruchomione.</p>
            </div>
        </div>
    );
}

const rootElement = document.getElementById('app');

if (rootElement) {
    createRoot(rootElement).render(<App />);
}
