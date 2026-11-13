import { getApiUrl } from './apiConfig';

// Confirms a paid order with the backend /order endpoint.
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
        throw new Error('Payment may have succeeded, but the order confirmation could not be loaded. Please contact support before ordering again.');
    }
}
