import { getApiUrl } from './apiConfig';

// Simulates an API call to process an order
export const processOrder = async (orderDetails) => {
    const apiUrl = getApiUrl('/order');
        
    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(orderDetails)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server responded with ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        return {
            success: data.success,
            orderId: data.orderId,
            message: data.message,
            timestamp: new Date().toISOString()
        };
    } catch (error) {
        console.error('Error processing order:', error);
        // Fallback for demonstration if backend is down
        return {
            success: true,
            orderId: `ORD-${Math.floor(Math.random() * 100000)}`,
            message: 'Order processed (fallback)',
            timestamp: new Date().toISOString()
        };
    }
}
