/**
 * MKB Supermarket - API Configuration
 * 
 * This file provides centralized API configuration for all frontend pages.
 * It automatically detects the correct backend URL based on the current environment.
 */

(function() {
    'use strict';

    // Determine the API base URL
    const hostname = globalThis.location.hostname;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
    
    // For localhost development, use port 3000
    // For production, use the same origin
    const API_BASE = isLocalhost 
        ? `http://${hostname}:3000` 
        : globalThis.location.origin;

    // Socket.io URL (same as API base for now)
    const SOCKET_URL = API_BASE;

    // Expose to global scope for other scripts
    globalThis.API_BASE = API_BASE;
    globalThis.SOCKET_URL = SOCKET_URL;

    // Log configuration for debugging
    console.log('[Config] API_BASE:', API_BASE);
    console.log('[Config] SOCKET_URL:', SOCKET_URL);
    console.log('[Config] Environment:', isLocalhost ? 'development' : 'production');
})();
