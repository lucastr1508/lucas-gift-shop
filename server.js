const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');

const app = express();

// 1. Cấu hình Cơ sở dữ liệu SQLite
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false
});

// 2. Định nghĩa Model Dữ liệu
const User = sequelize.define('User', {
    fullname: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING, defaultValue: 'staff' }
});

const Product = sequelize.define('Product', {
    name: { type: DataTypes.STRING, allowNull: false },
    price: { type: DataTypes.INTEGER, allowNull: false },
    image: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.STRING }
});

// 3. Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(session({
    secret: 'bi_mat_window_123',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 3600000 }
}));

app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// Middleware kiểm tra quyền Admin
function isAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        return next();
    }
    return res.status(403).send('Bạn không có quyền truy cập chức năng này!');
}

// 4. Routes (Tuyến đường)

// Trang chủ
app.get('/', async (req, res) => {
    const products = await Product.findAll();
    res.render('index', { products });
});

// Trang chi tiết sản phẩm
app.get('/product/:id', async (req, res) => {
    try {
        const product = await Product.findByPk(req.params.id);
        if (!product) return res.redirect('/');
        res.render('product-detail', { product });
    } catch (err) {
        res.redirect('/');
    }
});

// Trang mua hàng & chọn số lượng
app.get('/checkout/:id', async (req, res) => {
    if (!req.session.user) {
        return res.render('login', { error: 'Vui lòng đăng nhập để tiếp tục mua hàng!' });
    }

    try {
        const product = await Product.findByPk(req.params.id);
        if (!product) return res.redirect('/');
        res.render('checkout', { product });
    } catch (err) {
        res.redirect('/');
    }
});

// ĐĂNG NHẬP
app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });

        if (!user) { 
            return res.render('login', { error: 'Email hoặc mật khẩu không đúng!' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.render('login', { error: 'Email hoặc mật khẩu không đúng!' });
        }

        req.session.user = { id: user.id, fullname: user.fullname, email: user.email, role: user.role };
        res.redirect('/');
    } catch (err) {
        res.render('login', { error: 'Lỗi hệ thống, vui lòng thử lại!' });
    }
});

// Đăng xuất
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

// === QUẢN LÝ NHÂN VIÊN (ADMIN) ===
app.get('/admin/users', isAdmin, async (req, res) => {
    const staffList = await User.findAll({ where: { role: 'staff' } });
    res.render('manage-users', { staffList, error: null });
});

app.post('/admin/create-staff', isAdmin, async (req, res) => {
    const { fullname, email, password } = req.body;
    try {
        const existingUser = await User.findOne({ where: { email: email.trim().toLowerCase() } });
        if (existingUser) {
            const staffList = await User.findAll({ where: { role: 'staff' } });
            return res.render('manage-users', { staffList, error: 'Email này đã tồn tại!' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await User.create({
            fullname: fullname.trim(),
            email: email.trim().toLowerCase(),
            password: hashedPassword,
            role: 'staff'
        });

        res.redirect('/admin/users');
    } catch (err) {
        const staffList = await User.findAll({ where: { role: 'staff' } });
        res.render('manage-users', { staffList, error: 'Lỗi tạo nhân viên!' });
    }
});

app.get('/admin/delete-staff/:id', isAdmin, async (req, res) => {
    await User.destroy({ where: { id: req.params.id, role: 'staff' } });
    res.redirect('/admin/users');
});

// === QUẢN LÝ SẢN PHẨM (ADMIN) ===
app.get('/admin/add-product', isAdmin, (req, res) => {
    res.render('add-product', { error: null });
});

app.post('/admin/add-product', isAdmin, async (req, res) => {
    const { name, price, image, description } = req.body;
    try {
        await Product.create({
            name,
            price: parseInt(price),
            image: image || '/itunes.png',
            description
        });
        res.redirect('/');
    } catch (err) {
        res.render('add-product', { error: 'Lỗi thêm sản phẩm, vui lòng kiểm tra lại!' });
    }
});

app.get('/admin/edit-product/:id', isAdmin, async (req, res) => {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.redirect('/');
    res.render('edit-product', { product });
});

app.post('/admin/edit-product/:id', isAdmin, async (req, res) => {
    const { name, price, image, description } = req.body;
    await Product.update(
        { name, price: parseInt(price), image, description },
        { where: { id: req.params.id } }
    );
    res.redirect('/');
});

app.get('/admin/delete-product/:id', isAdmin, async (req, res) => {
    await Product.destroy({ where: { id: req.params.id } });
    res.redirect('/');
});

// 5. Khởi chạy Server
sequelize.sync().then(() => {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
});