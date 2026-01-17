const db = require('./db');

const updateStock = () => {
    const sql = 'UPDATE products SET stock = 100 WHERE stock <= 0';
    db.query(sql, (err, result) => {
        if (err) {
            console.error('Error updating stock:', err);
            return;
        }
        console.log(`Updated ${result.affectedRows} products to have stock of 100.`);
    });
};

updateStock();