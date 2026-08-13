const { Sequelize, DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');

// Kết nối đúng file database
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false
});

const User = sequelize.define('User', {
    fullname: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING, defaultValue: 'staff' }
});

async function runCLI() {
    const args = process.argv.slice(2);
    const command = args[0];

    // CHÚ Ý: Tuyệt đối dùng sync() không tham số để GIỮ NGUYÊN DỮ LIỆU
    await sequelize.sync();

    // 1. TẠO TÀI KHOẢN ADMIN
    if (command === 'create-admin') {
        const email = args[1];
        const password = args[2];
        const fullname = args[3] || 'Admin';

        if (!email || !password) {
            console.log('\n❌ LỖI: Thiếu email hoặc mật khẩu!');
            console.log('👉 Cú pháp: node manage-cli.js create-admin <email> <mat_khau> [ten_hien_thi]\n');
            process.exit(1);
        }

        try {
            const adminExists = await User.findOne({ where: { role: 'admin' } });
            if (adminExists) {
                console.log(`\n⚠️ HỆ THỐNG ĐÃ CÓ ADMIN: ${adminExists.email}\n`);
                process.exit(1);
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            await User.create({
                fullname: fullname,
                email: email.trim().toLowerCase(),
                password: hashedPassword,
                role: 'admin'
            });

            console.log(`\n✅ ĐÃ TẠO ADMIN THÀNH CÔNG: ${email}\n`);
        } catch (error) {
            console.log('\n❌ Lỗi:', error.message, '\n');
        }
    } 
    
    // 2. XÓA TÀI KHOẢN THEO EMAIL
    else if (command === 'delete') {
        const email = args[1];

        if (!email) {
            console.log('\n❌ LỖI: Thiếu email cần xóa!');
            console.log('👉 Cú pháp: node manage-cli.js delete <email_can_xoa>\n');
            process.exit(1);
        }

        const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
        if (!user) {
            console.log(`\n❌ KHÔNG TÌM THẤY TÀI KHOẢN NÀO CÓ EMAIL: ${email}\n`);
            process.exit(1);
        }

        await user.destroy();
        console.log(`\n✅ ĐÃ XÓA TÀI KHOẢN: ${email} (${user.role === 'admin' ? 'ADMIN' : 'Nhân viên'})\n`);
    }

    // 3. XEM DANH SÁCH TẤT CẢ TÀI KHOẢN
    else if (command === 'list') {
        const users = await User.findAll();
        if (users.length === 0) {
            console.log('\n⚠️ Chưa có tài khoản nào trong hệ thống!\n');
        } else {
            console.log('\n📋 DANH SÁCH TÀI KHOẢN TRÊN HỆ THỐNG:');
            console.table(users.map(u => ({
                ID: u.id,
                'Tên': u.fullname,
                Email: u.email,
                'Vai trò': u.role
            })));
            console.log('');
        }
    } 
    
    // HƯỚNG DẪN SỬ DỤNG
    else {
        console.log('\n🛠️ BỘ LỆNH QUẢN LÝ TÀI KHOẢN (CLI):');
        console.log(' 1. Tạo Admin:      node manage-cli.js create-admin [email] [mat_khau] [ten]');
        console.log(' 2. Xóa tài khoản:   node manage-cli.js delete [email_can_xoa]');
        console.log(' 3. Xem danh sách:   node manage-cli.js list\n');
    }
}

runCLI();