// API Configuration
const API_CONFIG = {
    // Update this with your actual API endpoint
    // For default AWS endpoint: https://xxx.execute-api.region.amazonaws.com/prod
    // For custom domain: https://tetris-api.yourdomain.com
    endpoint: 'https://tetris-api.yourdomain.com',
    
    // API endpoints
    endpoints: {
        submitScore: '/scores',
        getLeaderboard: '/leaderboard'
    },
    
    // Request configuration
    headers: {
        'Content-Type': 'application/json'
    },
    
    // Timeouts and retries
    timeout: 10000, // 10 seconds
    retries: 2
};

// Toast notification system
class Toast {
    static show(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container') || Toast.createContainer();
        
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        container.appendChild(toast);
        
        // Trigger animation
        setTimeout(() => toast.classList.add('show'), 10);
        
        // Remove after duration
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }
    
    static createContainer() {
        const container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
        return container;
    }
    
    static success(message) {
        Toast.show(message, 'success');
    }
    
    static error(message) {
        Toast.show(message, 'error', 5000);
    }
    
    static info(message) {
        Toast.show(message, 'info');
    }
}

// Loading state manager
class LoadingState {
    static show(elementId, message = 'Loading...') {
        const element = document.getElementById(elementId);
        if (!element) return;
        
        element.dataset.originalContent = element.innerHTML;
        element.innerHTML = `
            <div class="loading-spinner">
                <div class="spinner"></div>
                <span>${message}</span>
            </div>
        `;
        element.classList.add('loading');
    }
    
    static hide(elementId) {
        const element = document.getElementById(elementId);
        if (!element || !element.dataset.originalContent) return;
        
        element.innerHTML = element.dataset.originalContent;
        element.classList.remove('loading');
        delete element.dataset.originalContent;
    }
}

// Main API class
class TetrisAPI {
    constructor() {
        this.endpoint = API_CONFIG.endpoint;
    }
    
    // Helper method for making requests with timeout and retry
    async makeRequest(url, options = {}, retries = API_CONFIG.retries) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);
        
        try {
            const response = await fetch(url, {
                ...options,
                signal: controller.signal,
                headers: {
                    ...API_CONFIG.headers,
                    ...options.headers
                }
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            return data;
            
        } catch (error) {
            clearTimeout(timeoutId);
            
            // Retry logic
            if (retries > 0 && (error.name === 'AbortError' || error.message.includes('NetworkError'))) {
                console.log(`Retrying request... (${retries} retries left)`);
                await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retry
                return this.makeRequest(url, options, retries - 1);
            }
            
            throw error;
        }
    }
    
    // Submit score to leaderboard
    async submitScore(playerName, score, level, lines) {
        try {
            LoadingState.show('score-modal', 'Submitting score...');
            
            const data = await this.makeRequest(
                `${this.endpoint}${API_CONFIG.endpoints.submitScore}`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        playerName,
                        score,
                        level,
                        lines
                    })
                }
            );
            
            LoadingState.hide('score-modal');
            
            if (data.success) {
                Toast.success(data.message || 'Score submitted successfully!');
                return data;
            } else {
                throw new Error(data.error || 'Failed to submit score');
            }
            
        } catch (error) {
            LoadingState.hide('score-modal');
            
            if (error.name === 'AbortError') {
                Toast.error('Request timed out. Please check your connection and try again.');
            } else if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
                Toast.error('Network error. Please check your internet connection.');
            } else {
                Toast.error(`Failed to submit score: ${error.message}`);
            }
            
            throw error;
        }
    }
    
    // Get leaderboard data
    async getLeaderboard() {
        try {
            const data = await this.makeRequest(
                `${this.endpoint}${API_CONFIG.endpoints.getLeaderboard}`
            );
            
            if (data.success && data.leaderboard) {
                return data.leaderboard;
            } else {
                throw new Error(data.error || 'Invalid leaderboard data');
            }
            
        } catch (error) {
            console.error('Failed to fetch leaderboard:', error);
            
            // Return empty array instead of throwing to allow game to continue
            if (error.name === 'AbortError' || error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
                Toast.error('Could not load leaderboard. Check your connection.');
            }
            
            return [];
        }
    }
    
    // Validate API endpoint configuration
    validateEndpoint() {
        if (this.endpoint.includes('yourdomain.com')) {
            console.warn('⚠️ API endpoint not configured! Update API_CONFIG.endpoint in api.js');
            Toast.error('API endpoint not configured. Please update the configuration.');
            return false;
        }
        return true;
    }
}

// Create and export singleton instance
const tetrisAPI = new TetrisAPI();

// Log warning if endpoint not configured
if (!tetrisAPI.validateEndpoint()) {
    console.error('Please update the API endpoint in website-fe-only/api.js');
}

// Export for use in other modules
window.TetrisAPI = tetrisAPI;
window.Toast = Toast;
window.LoadingState = LoadingState;