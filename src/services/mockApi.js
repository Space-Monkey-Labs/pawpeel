// Simulates an API call to process an order
export const processOrder = async (orderDetails) => {
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve({
                success: true,
                orderId: `ORD-${Math.floor(Math.random() * 100000)}`,
                message: 'Order processed successfully!',
                timestamp: new Date().toISOString()
            })
        }, 2000) // Simulate 2s network delay
    })
}
