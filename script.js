// قاعدة البيانات المحلية
class LocalDatabase {
    constructor() {
        this.dresses = this.load('dresses') || [];
        this.customers = this.load('customers') || [];
        this.rentals = this.load('rentals') || [];
        this.sales = this.load('sales') || [];
        this.activities = this.load('activities') || [];
        this.treasury = this.load('treasury') || [];
        this.expenses = this.load('expenses') || [];
        this.equipment = this.load('equipment') || [];
        this.users = this.load('users') || [];
        this.customerTransactions = this.load('customerTransactions') || [];
    }

    // تحويل الأرقام العربية إلى إنجليزية
    toEnglishNumber(num) {
        if (num === null || num === undefined || num === '') return '';
        return num.toString();
    }

    load(key) {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    }

    save(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
        this.updateUI();
    }

    // الفساتين
    addDress(dress) {
        dress.id = Date.now().toString();
        dress.status = 'متاح';
        this.dresses.push(dress);
        this.save('dresses', this.dresses);
        this.addActivity('إضافة فستان', `تم إضافة الفستان: ${dress.name}`);
        return dress;
    }

    updateDress(id, updatedDress) {
        const index = this.dresses.findIndex(d => d.id === id);
        if (index !== -1) {
            this.dresses[index] = { ...this.dresses[index], ...updatedDress };
            this.save('dresses', this.dresses);
            this.addActivity('تحديث فستان', `تم تحديث الفستان: ${this.dresses[index].name}`);
        }
    }

    deleteDress(id) {
        const dress = this.dresses.find(d => d.id === id);
        this.dresses = this.dresses.filter(d => d.id !== id);
        this.save('dresses', this.dresses);
        this.addActivity('حذف فستان', `تم حذف الفستان: ${dress.name}`);
    }

    // العملاء
    addCustomer(customer) {
        customer.id = Date.now().toString();
        customer.balance = 0; // رصيد العميل
        this.customers.push(customer);
        this.save('customers', this.customers);
        this.addActivity('إضافة عميل', `تم إضافة العميل: ${customer.name}`);
        return customer;
    }

    updateCustomer(id, updatedCustomer) {
        const index = this.customers.findIndex(c => c.id === id);
        if (index !== -1) {
            this.customers[index] = { ...this.customers[index], ...updatedCustomer };
            this.save('customers', this.customers);
        }
    }

    deleteCustomer(id) {
        const customer = this.customers.find(c => c.id === id);
        this.customers = this.customers.filter(c => c.id !== id);
        this.save('customers', this.customers);
        this.addActivity('حذف عميل', `تم حذف العميل: ${customer.name}`);
    }

    getCustomerBalance(customerId) {
        const customer = this.customers.find(c => c.id === customerId);
        return customer ? customer.balance || 0 : 0;
    }

    updateCustomerBalance(customerId, amount) {
        const index = this.customers.findIndex(c => c.id === customerId);
        if (index !== -1) {
            this.customers[index].balance = (this.customers[index].balance || 0) + amount;
            this.save('customers', this.customers);
        }
    }

    // حركات العملاء
    addCustomerTransaction(transaction) {
        transaction.id = Date.now().toString();
        transaction.date = new Date().toISOString().split('T')[0];
        transaction.time = new Date().toLocaleString('ar-EG');
        this.customerTransactions.push(transaction);
        this.save('customerTransactions', this.customerTransactions);
        
        // تحديث رصيد العميل
        this.updateCustomerBalance(transaction.customerId, transaction.amount);
        
        this.addActivity(transaction.type, `${transaction.type}: ${transaction.customerName} - ${Math.abs(transaction.amount)} دينار ليبي`);
        return transaction;
    }

    getCustomerTransactions(customerId) {
        return this.customerTransactions.filter(t => t.customerId === customerId);
    }

    // عمليات الإيجار
    addRental(rental) {
        rental.id = Date.now().toString();
        rental.status = 'نشط';
        rental.depositReturned = false;
        this.rentals.push(rental);
        
        // تحديث حالة الفستان
        this.updateDress(rental.dressId, { status: 'مؤجر' });
        
        // إضافة للخزينة فقط إذا كان مدفوع
        if (rental.paymentMethod === 'مدفوع') {
            this.addToTreasury('إيراد إيجار', `إيجار فستان: ${rental.dressName}`, parseFloat(rental.amount));
            this.addToTreasury('ضمان إيجار', `ضمان فستان: ${rental.dressName}`, parseFloat(rental.deposit));
        } else {
            // إذا كان آجل - إضافة لحساب العميل
            const customer = this.customers.find(c => c.id === rental.customerId);
            if (customer) {
                this.addCustomerTransaction({
                    customerId: rental.customerId,
                    customerName: rental.customerName,
                    type: 'إيجار آجل',
                    amount: -parseFloat(rental.amount), // مدين
                    notes: `إيجار فستان: ${rental.dressName}`
                });
            }
            // الضمان يضاف للخزينة دائماً
            this.addToTreasury('ضمان إيجار', `ضمان فستان: ${rental.dressName}`, parseFloat(rental.deposit));
        }
        
        this.save('rentals', this.rentals);
        this.addActivity('عملية إيجار', `تم تسجيل عملية إيجار جديدة (${rental.paymentMethod}) بمبلغ ${rental.amount} دينار ليبي وضمان ${rental.deposit} دينار ليبي`);
        return rental;
    }

    returnRental(id) {
        const index = this.rentals.findIndex(r => r.id === id);
        if (index !== -1) {
            this.rentals[index].status = 'مرتجع';
            this.updateDress(this.rentals[index].dressId, { status: 'متاح' });
            this.save('rentals', this.rentals);
            this.addActivity('إرجاع فستان', `تم إرجاع الفستان من عملية الإيجار`);
        }
    }

    deleteRental(id) {
        const rental = this.rentals.find(r => r.id === id);
        if (rental && rental.status === 'نشط') {
            this.updateDress(rental.dressId, { status: 'متاح' });
        }
        
        // خصم مبلغ الإيجار من الخزينة فقط إذا كان مدفوع
        if (rental) {
            if (rental.paymentMethod === 'مدفوع') {
                this.addToTreasury('إلغاء إيجار', `إلغاء عملية إيجار: ${rental.dressName}`, -parseFloat(rental.amount));
            } else {
                // إذا كان آجل - عكس الحركة في حساب العميل
                this.updateCustomerBalance(rental.customerId, parseFloat(rental.amount));
            }
            
            // خصم الضمان من الخزينة إذا كان موجود
            if (rental.deposit && parseFloat(rental.deposit) > 0) {
                this.addToTreasury('إلغاء ضمان', `إلغاء ضمان إيجار: ${rental.dressName}`, -parseFloat(rental.deposit));
            }
            
            // إضافة الضمان المسترجع إلى الخزينة إذا تم الإرجاع
            if (rental.status === 'مرتجع' && rental.refundAmount) {
                this.addToTreasury('إلغاء إرجاع ضمان', `إلغاء إرجاع ضمان: ${rental.dressName}`, parseFloat(rental.refundAmount));
            }
            
            // خصم الخصومات إذا كانت موجودة
            if (rental.deduction && parseFloat(rental.deduction) > 0) {
                this.addToTreasury('إلغاء خصم', `إلغاء خصم من ضمان: ${rental.dressName}`, -parseFloat(rental.deduction));
            }
        }
        
        this.rentals = this.rentals.filter(r => r.id !== id);
        this.save('rentals', this.rentals);
        this.addActivity('حذف عملية إيجار', `تم حذف عملية إيجار${rental ? ': ' + rental.dressName : ''}`);
    }

    // عمليات البيع
    addSale(sale) {
        sale.id = Date.now().toString();
        this.sales.push(sale);
        
        // تحديث حالة الفستان
        this.updateDress(sale.dressId, { status: 'مباع' });
        
        // إضافة للخزينة
        this.addToTreasury('إيراد بيع', `بيع فستان: ${sale.dressName}`, parseFloat(sale.amount));
        
        this.save('sales', this.sales);
        this.addActivity('عملية بيع', `تم تسجيل عملية بيع بمبلغ ${sale.amount} دينار ليبي`);
        return sale;
    }

    deleteSale(id) {
        const sale = this.sales.find(s => s.id === id);
        
        if (sale) {
            // إرجاع حالة الفستان إلى متاح
            this.updateDress(sale.dressId, { status: 'متاح' });
            
            // خصم مبلغ البيع من الخزينة
            this.addToTreasury('إلغاء بيع', `إلغاء عملية بيع: ${sale.dressName}`, -parseFloat(sale.amount));
        }
        
        this.sales = this.sales.filter(s => s.id !== id);
        this.save('sales', this.sales);
        this.addActivity('حذف عملية بيع', `تم حذف عملية بيع${sale ? ': ' + sale.dressName : ''}`);
    }

    // الأنشطة
    addActivity(type, details) {
        const activity = {
            id: Date.now().toString(),
            type,
            details,
            time: new Date().toLocaleString('ar-EG')
        };
        this.activities.unshift(activity);
        if (this.activities.length > 50) {
            this.activities = this.activities.slice(0, 50);
        }
        this.save('activities', this.activities);
    }

    // الخزينة
    addToTreasury(type, description, amount) {
        const currentBalance = this.getTreasuryBalance();
        const transaction = {
            id: Date.now().toString(),
            type,
            description,
            amount,
            balance: currentBalance + amount,
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleString('ar-EG')
        };
        this.treasury.unshift(transaction);
        this.save('treasury', this.treasury);
    }

    addExpense(expense) {
        const currentBalance = this.getTreasuryBalance();
        const transaction = {
            id: Date.now().toString(),
            type: 'مصروف',
            description: expense.description,
            amount: -parseFloat(expense.amount),
            balance: currentBalance - parseFloat(expense.amount),
            date: expense.date,
            time: new Date().toLocaleString('ar-EG')
        };
        this.treasury.unshift(transaction);
        this.expenses.push(expense);
        this.save('treasury', this.treasury);
        this.save('expenses', this.expenses);
        this.addActivity('مصروف', `تم تسجيل مصروف: ${expense.description} بمبلغ ${expense.amount} دينار ليبي`);
        return transaction;
    }

    getTreasuryBalance() {
        if (this.treasury.length === 0) return 0;
        return this.treasury[0].balance;
    }

    getTotalIncome() {
        return this.treasury
            .filter(t => t.amount > 0)
            .reduce((sum, t) => sum + t.amount, 0);
    }

    getTotalExpenses() {
        return Math.abs(this.treasury
            .filter(t => t.amount < 0)
            .reduce((sum, t) => sum + t.amount, 0));
    }

    // التجهيزات
    addEquipment(equipment) {
        equipment.id = Date.now().toString();
        this.equipment.push(equipment);
        this.save('equipment', this.equipment);
        this.addActivity('إضافة تجهيز', `تم إضافة تجهيز: ${equipment.name} بتكلفة ${equipment.cost} دينار ليبي`);
        return equipment;
    }

    deleteEquipment(id) {
        const equipment = this.equipment.find(e => e.id === id);
        this.equipment = this.equipment.filter(e => e.id !== id);
        this.save('equipment', this.equipment);
        this.addActivity('حذف تجهيز', `تم حذف التجهيز: ${equipment.name}`);
    }

    // المستخدمون
    addUser(user) {
        user.id = Date.now().toString();
        this.users.push(user);
        this.save('users', this.users);
        this.addActivity('إضافة مستخدم', `تم إضافة مستخدم: ${user.name} (صلاحية: ${this.getRoleText(user.role)})`);
        return user;
    }

    updateUser(id, updatedUser) {
        const index = this.users.findIndex(u => u.id === id);
        if (index !== -1) {
            this.users[index] = { ...this.users[index], ...updatedUser };
            this.save('users', this.users);
            this.addActivity('تحديث مستخدم', `تم تحديث بيانات المستخدم: ${updatedUser.name}`);
        }
    }

    deleteUser(id) {
        const user = this.users.find(u => u.id === id);
        this.users = this.users.filter(u => u.id !== id);
        this.save('users', this.users);
        this.addActivity('حذف مستخدم', `تم حذف المستخدم: ${user.name}`);
    }

    getRoleText(role) {
        const roles = {
            'admin': 'مدير',
            'user': 'مستخدم',
            'viewer': 'مشاهد'
        };
        return roles[role] || role;
    }

    updateUI() {
        if (window.app) {
            window.app.updateDashboard();
            window.app.renderDresses();
            window.app.renderCustomers();
            window.app.renderRentals();
            window.app.renderSales();
            window.app.updateReports();
            window.app.renderTreasury();
            window.app.renderAssets();
            window.app.renderUsers();
        }
    }
}

// التطبيق الرئيسي
class BoutiqueApp {
    constructor() {
        this.db = new LocalDatabase();
        this.currentEditId = null;
        this.currentUser = this.checkAuth();
        this.initializeEventListeners();
        this.switchPage('dashboard');
        this.updateDashboard();
        this.updateReports();
        this.renderTreasury();
        this.renderAssets();
        this.displayUserInfo();
    }

    checkAuth() {
        const user = JSON.parse(localStorage.getItem('currentUser'));
        if (!user) {
            window.location.href = 'login.html';
            return null;
        }
        return user;
    }

    displayUserInfo() {
        if (this.currentUser) {
            document.getElementById('userInfo').textContent = `👤 ${this.currentUser.name} (${this.db.getRoleText(this.currentUser.role)})`;
        }
    }

    initializeEventListeners() {
        // التنقل بين الصفحات
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                const page = item.getAttribute('data-page');
                this.switchPage(page);
            });
        });

        // أزرار الإضافة
        document.getElementById('addDressBtn').addEventListener('click', () => this.openDressModal());
        document.getElementById('addCustomerBtn').addEventListener('click', () => this.openCustomerModal());
        document.getElementById('addRentBtn').addEventListener('click', () => this.openRentModal());
        document.getElementById('addSaleBtn').addEventListener('click', () => this.openSaleModal());
        document.getElementById('addExpenseBtn').addEventListener('click', () => this.openExpenseModal());
        document.getElementById('addEquipmentBtn').addEventListener('click', () => this.openEquipmentModal());
        document.getElementById('updateDressCostsBtn').addEventListener('click', () => this.updateDressCosts());
        document.getElementById('addUserBtn').addEventListener('click', () => this.openUserModal());
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());

        // النماذج
        document.getElementById('dressForm').addEventListener('submit', (e) => this.saveDress(e));
        document.getElementById('customerForm').addEventListener('submit', (e) => this.saveCustomer(e));
        document.getElementById('rentForm').addEventListener('submit', (e) => this.saveRental(e));
        document.getElementById('saleForm').addEventListener('submit', (e) => this.saveSale(e));
        document.getElementById('expenseForm').addEventListener('submit', (e) => this.saveExpense(e));
        document.getElementById('equipmentForm').addEventListener('submit', (e) => this.saveEquipment(e));
        document.getElementById('returnForm').addEventListener('submit', (e) => this.processReturn(e));
        document.getElementById('userForm').addEventListener('submit', (e) => this.saveUser(e));
        document.getElementById('receiptForm').addEventListener('submit', (e) => this.saveReceipt(e));
        document.getElementById('paymentForm').addEventListener('submit', (e) => this.savePayment(e));

        // معاينة الصورة
        document.getElementById('dressImage').addEventListener('change', (e) => this.previewImage(e));

        // أزرار الإلغاء والإغلاق
        document.querySelectorAll('.close, #cancelDress, #cancelCustomer, #cancelRent, #cancelSale, #cancelExpense, #cancelEquipment, #cancelReturn, #cancelUser, #cancelReceipt, #cancelPayment').forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });

        // تحديث حساب الضمان
        document.getElementById('deductionAmount').addEventListener('input', (e) => this.updateDepositCalculation());

        // البحث
        document.getElementById('searchDress').addEventListener('input', (e) => this.searchDresses(e.target.value));

        // إغلاق النوافذ عند النقر خارجها
        window.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.closeAllModals();
            }
        });
    }

    switchPage(pageName) {
        // تحديث القائمة
        document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
        document.querySelector(`[data-page="${pageName}"]`).classList.add('active');

        // تحديث المحتوى
        document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
        document.getElementById(pageName).classList.add('active');

        // تحديث البيانات
        if (pageName === 'dresses') this.renderDresses();
        if (pageName === 'customers') this.renderCustomers();
        if (pageName === 'rent') this.renderRentals();
        if (pageName === 'sale') this.renderSales();
        if (pageName === 'reports') this.updateReports();
        if (pageName === 'treasury') this.renderTreasury();
        if (pageName === 'assets') this.renderAssets();
        if (pageName === 'users') {
            if (this.currentUser.role !== 'admin') {
                alert('ليس لديك صلاحية للوصول إلى هذه الصفحة');
                this.switchPage('dashboard');
            } else {
                this.renderUsers();
            }
        }
    }

    // لوحة التحكم
    updateDashboard() {
        document.getElementById('totalDresses').textContent = this.db.dresses.length;
        document.getElementById('rentedDresses').textContent = 
            this.db.dresses.filter(d => d.status === 'مؤجر').length;
        
        const balance = this.db.getTreasuryBalance();
        document.getElementById('dashboardBalance').textContent = balance.toFixed(2) + ' دينار ليبي';
        
        document.getElementById('totalCustomers').textContent = this.db.customers.length;

        // الأنشطة الأخيرة
        this.renderActivities();
    }

    renderActivities() {
        const container = document.getElementById('recentActivities');
        if (this.db.activities.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #95a5a6; padding: 20px;">لا توجد أنشطة حتى الآن</p>';
            return;
        }

        container.innerHTML = this.db.activities.slice(0, 10).map(activity => `
            <div class="activity-item">
                <div class="activity-info">
                    <div class="activity-type">${activity.type}</div>
                    <div class="activity-details">${activity.details}</div>
                </div>
                <div class="activity-time">${activity.time}</div>
            </div>
        `).join('');
    }

    // الفساتين
    openDressModal(dressId = null) {
        this.currentEditId = dressId;
        const modal = document.getElementById('dressModal');
        const form = document.getElementById('dressForm');
        const imagePreview = document.getElementById('imagePreview');
        const modalTitle = document.getElementById('dressModalTitle');
        
        if (dressId) {
            modalTitle.textContent = 'تعديل بيانات الفستان';
            const dress = this.db.dresses.find(d => d.id === dressId);
            document.getElementById('dressName').value = dress.name;
            document.getElementById('dressSize').value = dress.size;
            document.getElementById('dressColor').value = dress.color;
            document.getElementById('rentPrice').value = dress.rentPrice;
            document.getElementById('salePrice').value = dress.salePrice;
            document.getElementById('dressNotes').value = dress.notes || '';
            document.getElementById('dressCost').value = dress.cost || '';
            document.getElementById('purchaseDate').value = dress.purchaseDate || '';
            
            // عرض الصورة الحالية
            if (dress.image) {
                imagePreview.innerHTML = `<img src="${dress.image}" alt="صورة الفستان">`;
                imagePreview.classList.remove('empty');
            } else {
                imagePreview.innerHTML = '';
                imagePreview.classList.add('empty');
            }
        } else {
            modalTitle.textContent = 'إضافة فستان جديد';
            form.reset();
            imagePreview.innerHTML = '';
            imagePreview.classList.add('empty');
        }
        
        modal.style.display = 'block';
    }

    previewImage(event) {
        const file = event.target.files[0];
        const preview = document.getElementById('imagePreview');
        
        if (file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                preview.innerHTML = `<img src="${e.target.result}" alt="معاينة الصورة">`;
                preview.classList.remove('empty');
            };
            reader.readAsDataURL(file);
        } else {
            preview.innerHTML = '';
            preview.classList.add('empty');
        }
    }

    saveDress(e) {
        e.preventDefault();
        
        const imageFile = document.getElementById('dressImage').files[0];
        const dress = {
            name: document.getElementById('dressName').value,
            size: document.getElementById('dressSize').value,
            color: document.getElementById('dressColor').value,
            rentPrice: document.getElementById('rentPrice').value,
            salePrice: document.getElementById('salePrice').value,
            notes: document.getElementById('dressNotes').value,
            cost: document.getElementById('dressCost').value,
            purchaseDate: document.getElementById('purchaseDate').value
        };

        // حفظ الصورة إذا تم اختيارها
        if (imageFile) {
            const reader = new FileReader();
            reader.onload = (e) => {
                dress.image = e.target.result;
                this.saveDressData(dress);
            };
            reader.readAsDataURL(imageFile);
        } else {
            // إذا كان تعديل ولم يتم تغيير الصورة
            if (this.currentEditId) {
                const existingDress = this.db.dresses.find(d => d.id === this.currentEditId);
                if (existingDress && existingDress.image) {
                    dress.image = existingDress.image;
                }
            }
            this.saveDressData(dress);
        }
    }

    saveDressData(dress) {
        if (this.currentEditId) {
            this.db.updateDress(this.currentEditId, dress);
        } else {
            this.db.addDress(dress);
        }

        this.closeAllModals();
        this.renderDresses();
        this.renderAssets();
    }

    renderDresses(dresses = null) {
        const tbody = document.getElementById('dressesTableBody');
        const data = dresses || this.db.dresses;

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد فساتين حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(dress => `
            <tr>
                <td class="dress-image-cell">
                    ${dress.image ? 
                        `<img src="${dress.image}" alt="${dress.name}" onclick="app.showImageModal('${dress.image}', '${dress.name}')" />` : 
                        '<div class="dress-image-placeholder">👗</div>'
                    }
                </td>
                <td>#${dress.id.slice(-6)}</td>
                <td>${dress.name}</td>
                <td>${dress.size}</td>
                <td>${dress.color}</td>
                <td>${dress.rentPrice} دينار ليبي</td>
                <td>${dress.salePrice} دينار ليبي</td>
                <td><span class="status-badge status-${dress.status === 'متاح' ? 'available' : dress.status === 'مؤجر' ? 'rented' : 'sold'}">${dress.status}</span></td>
                <td>
                    <button class="btn btn-info" onclick="app.openDressModal('${dress.id}')">تعديل</button>
                    <button class="btn btn-danger" onclick="app.deleteDress('${dress.id}')">حذف</button>
                </td>
            </tr>
        `).join('');
    }

    searchDresses(query) {
        const filtered = this.db.dresses.filter(dress => 
            dress.name.includes(query) || 
            dress.color.includes(query) || 
            dress.size.includes(query)
        );
        this.renderDresses(filtered);
    }

    deleteDress(id) {
        if (confirm('هل أنت متأكد من حذف هذا الفستان؟')) {
            this.db.deleteDress(id);
            this.renderDresses();
        }
    }

    // العملاء
    openCustomerModal() {
        document.getElementById('customerModal').style.display = 'block';
        document.getElementById('customerForm').reset();
    }

    saveCustomer(e) {
        e.preventDefault();
        
        const customer = {
            name: document.getElementById('customerName').value,
            phone: document.getElementById('customerPhone').value,
            address: document.getElementById('customerAddress').value
        };

        this.db.addCustomer(customer);
        this.closeAllModals();
        this.renderCustomers();
    }

    renderCustomers() {
        const tbody = document.getElementById('customersTableBody');

        if (this.db.customers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #95a5a6;">لا يوجد عملاء حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.customers.map(customer => {
            const balance = customer.balance || 0;
            const balanceClass = balance > 0 ? 'credit' : balance < 0 ? 'debit' : '';
            return `
                <tr>
                    <td>#${customer.id.slice(-6)}</td>
                    <td>${customer.name}</td>
                    <td>${customer.phone}</td>
                    <td>${customer.address || '-'}</td>
                    <td class="${balanceClass}" style="font-weight: bold;">${balance.toFixed(2)} دينار ليبي</td>
                    <td>
                        <button class="btn btn-success" onclick="app.openReceiptModal('${customer.id}')">قبض</button>
                        <button class="btn btn-warning" onclick="app.openPaymentModal('${customer.id}')">دفع</button>
                        <button class="btn btn-info" onclick="app.openStatementModal('${customer.id}')">كشف حساب</button>
                        <button class="btn btn-danger" onclick="app.deleteCustomer('${customer.id}')">حذف</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    deleteCustomer(id) {
        if (confirm('هل أنت متأكد من حذف هذا العميل؟')) {
            this.db.deleteCustomer(id);
            this.renderCustomers();
        }
    }

    // عمليات الإيجار
    openRentModal() {
        const modal = document.getElementById('rentModal');
        this.populateCustomerSelect('rentCustomer');
        this.populateDressSelect('rentDress', 'متاح');
        
        // تعيين التاريخ الحالي
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('rentStartDate').value = today;
        
        modal.style.display = 'block';
    }

    populateCustomerSelect(selectId) {
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">اختر العميل</option>' +
            this.db.customers.map(customer => 
                `<option value="${customer.id}">${customer.name} - ${customer.phone}</option>`
            ).join('');
    }

    populateDressSelect(selectId, status = null) {
        const select = document.getElementById(selectId);
        const dresses = status ? this.db.dresses.filter(d => d.status === status) : this.db.dresses;
        
        select.innerHTML = '<option value="">اختر الفستان</option>' +
            dresses.map(dress => 
                `<option value="${dress.id}" data-price="${dress.rentPrice}">${dress.name} - ${dress.color} - ${dress.size}</option>`
            ).join('');

        // تحديث السعر تلقائياً
        select.addEventListener('change', (e) => {
            const option = e.target.selectedOptions[0];
            if (option && option.dataset.price) {
                const priceField = selectId === 'rentDress' ? 'rentAmount' : 'saleAmount';
                document.getElementById(priceField).value = option.dataset.price;
            }
        });
    }

    saveRental(e) {
        e.preventDefault();
        
        const rental = {
            customerId: document.getElementById('rentCustomer').value,
            dressId: document.getElementById('rentDress').value,
            startDate: document.getElementById('rentStartDate').value,
            endDate: document.getElementById('rentEndDate').value,
            amount: document.getElementById('rentAmount').value,
            paymentMethod: document.getElementById('rentPaymentMethod').value,
            deposit: document.getElementById('depositAmount').value,
            notes: document.getElementById('rentNotes').value
        };

        const customer = this.db.customers.find(c => c.id === rental.customerId);
        const dress = this.db.dresses.find(d => d.id === rental.dressId);
        
        rental.customerName = customer.name;
        rental.dressName = dress.name;

        this.db.addRental(rental);
        this.closeAllModals();
        this.renderRentals();
    }

    renderRentals() {
        const tbody = document.getElementById('rentTableBody');

        if (this.db.rentals.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد عمليات إيجار حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.rentals.map(rental => {
            const paymentBadge = rental.paymentMethod === 'مدفوع' ? 'status-available' : 'status-rented';
            return `
            <tr>
                <td>#${rental.id.slice(-6)}</td>
                <td>${rental.customerName}</td>
                <td>${rental.dressName}</td>
                <td>${rental.startDate}</td>
                <td>${rental.endDate}</td>
                <td>${rental.amount} دينار ليبي</td>
                <td><span class="status-badge ${paymentBadge}">${rental.paymentMethod || 'مدفوع'}</span></td>
                <td>${rental.deposit} دينار ليبي</td>
                <td><span class="status-badge status-${rental.status === 'نشط' ? 'active' : 'returned'}">${rental.status}</span></td>
                <td>
                    <button class="btn btn-info" onclick="app.showRentReceipt('${rental.id}')">إيصال</button>
                    ${rental.status === 'نشط' ? 
                        `<button class="btn btn-success" onclick="app.openReturnModal('${rental.id}')">إرجاع</button>` : 
                        ''}
                    <button class="btn btn-danger" onclick="app.deleteRental('${rental.id}')">حذف</button>
                </td>
            </tr>
            `;
        }).join('');
    }

    returnRental(id) {
        if (confirm('هل تم إرجاع الفستان؟')) {
            this.db.returnRental(id);
            this.renderRentals();
        }
    }

    openReturnModal(rentalId) {
        const rental = this.db.rentals.find(r => r.id === rentalId);
        if (!rental) return;

        this.currentReturnId = rentalId;
        const customer = this.db.customers.find(c => c.id === rental.customerId);
        
        document.getElementById('returnInfo').innerHTML = `
            <p><strong>العميل:</strong> ${customer.name}</p>
            <p><strong>الفستان:</strong> ${rental.dressName}</p>
            <p><strong>مبلغ الإيجار:</strong> ${rental.amount} دينار ليبي</p>
            <p><strong>قيمة الضمان:</strong> ${rental.deposit} دينار ليبي</p>
        `;
        
        document.getElementById('depositValue').textContent = rental.deposit;
        document.getElementById('deductValue').textContent = '0';
        document.getElementById('refundValue').textContent = rental.deposit;
        document.getElementById('deductionAmount').value = '0';
        document.getElementById('returnCondition').value = 'سليم';
        document.getElementById('returnNotes').value = '';
        
        document.getElementById('returnModal').style.display = 'block';
    }

    updateDepositCalculation() {
        const rental = this.db.rentals.find(r => r.id === this.currentReturnId);
        if (!rental) return;

        const deposit = parseFloat(rental.deposit);
        const deduction = parseFloat(document.getElementById('deductionAmount').value) || 0;
        const refund = Math.max(0, deposit - deduction);

        document.getElementById('deductValue').textContent = deduction.toFixed(2);
        document.getElementById('refundValue').textContent = refund.toFixed(2);
    }

    processReturn(e) {
        e.preventDefault();
        
        const rental = this.db.rentals.find(r => r.id === this.currentReturnId);
        if (!rental) return;

        const returnData = {
            condition: document.getElementById('returnCondition').value,
            deduction: parseFloat(document.getElementById('deductionAmount').value) || 0,
            notes: document.getElementById('returnNotes').value,
            returnDate: new Date().toISOString().split('T')[0]
        };

        // تحديث بيانات الإيجار
        const index = this.db.rentals.findIndex(r => r.id === this.currentReturnId);
        this.db.rentals[index] = {
            ...rental,
            status: 'مرتجع',
            returnCondition: returnData.condition,
            deduction: returnData.deduction,
            returnNotes: returnData.notes,
            returnDate: returnData.returnDate,
            refundAmount: parseFloat(rental.deposit) - returnData.deduction
        };

        // تحديث حالة الفستان
        this.db.updateDress(rental.dressId, { status: 'متاح' });

        // إرجاع الضمان بعد الخصم
        const refundAmount = parseFloat(rental.deposit) - returnData.deduction;
        if (refundAmount > 0) {
            this.db.addToTreasury('إرجاع ضمان', `إرجاع ضمان فستان: ${rental.dressName} - الحالة: ${returnData.condition}`, -refundAmount);
        }

        // إذا كان هناك خصم
        if (returnData.deduction > 0) {
            this.db.addToTreasury('خصم من ضمان', `خصم من ضمان فستان: ${rental.dressName} - السبب: ${returnData.condition}`, returnData.deduction);
        }

        this.db.save('rentals', this.db.rentals);
        this.db.addActivity('إرجاع فستان', 
            `تم إرجاع فستان ${rental.dressName} - الحالة: ${returnData.condition} - خصم: ${returnData.deduction} دينار ليبي - مسترجع: ${refundAmount} دينار ليبي`);

        this.closeAllModals();
        this.renderRentals();
    }

    deleteRental(id) {
        if (confirm('هل أنت متأكد من حذف هذه العملية؟')) {
            this.db.deleteRental(id);
            this.renderRentals();
        }
    }

    // عمليات البيع
    openSaleModal() {
        const modal = document.getElementById('saleModal');
        this.populateCustomerSelect('saleCustomer');
        
        const select = document.getElementById('saleDress');
        const dresses = this.db.dresses.filter(d => d.status === 'متاح');
        
        select.innerHTML = '<option value="">اختر الفستان</option>' +
            dresses.map(dress => 
                `<option value="${dress.id}" data-price="${dress.salePrice}">${dress.name} - ${dress.color} - ${dress.size}</option>`
            ).join('');

        select.addEventListener('change', (e) => {
            const option = e.target.selectedOptions[0];
            if (option && option.dataset.price) {
                document.getElementById('saleAmount').value = option.dataset.price;
            }
        });
        
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('saleDate').value = today;
        
        modal.style.display = 'block';
    }

    saveSale(e) {
        e.preventDefault();
        
        const sale = {
            customerId: document.getElementById('saleCustomer').value,
            dressId: document.getElementById('saleDress').value,
            date: document.getElementById('saleDate').value,
            amount: document.getElementById('saleAmount').value,
            notes: document.getElementById('saleNotes').value
        };

        const customer = this.db.customers.find(c => c.id === sale.customerId);
        const dress = this.db.dresses.find(d => d.id === sale.dressId);
        
        sale.customerName = customer.name;
        sale.dressName = dress.name;

        this.db.addSale(sale);
        this.closeAllModals();
        this.renderSales();
    }

    renderSales() {
        const tbody = document.getElementById('saleTableBody');

        if (this.db.sales.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد عمليات بيع حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.sales.map(sale => `
            <tr>
                <td>#${sale.id.slice(-6)}</td>
                <td>${sale.customerName}</td>
                <td>${sale.dressName}</td>
                <td>${sale.date}</td>
                <td>${sale.amount} دينار ليبي</td>
                <td>
                    <button class="btn btn-info" onclick="app.showSaleInvoice('${sale.id}')">فاتورة</button>
                    <button class="btn btn-danger" onclick="app.deleteSale('${sale.id}')">حذف</button>
                </td>
            </tr>
        `).join('');
    }

    deleteSale(id) {
        if (confirm('هل أنت متأكد من حذف هذه العملية؟')) {
            this.db.deleteSale(id);
            this.renderSales();
        }
    }

    // التقارير
    updateReports() {
        // تقرير الإيجارات
        const totalRents = this.db.rentals.length;
        const activeRents = this.db.rentals.filter(r => r.status === 'نشط').length;
        const returnedRents = this.db.rentals.filter(r => r.status === 'مرتجع').length;
        const totalRentIncome = this.db.rentals.reduce((sum, r) => sum + parseFloat(r.amount), 0);
        const totalDeposits = this.db.rentals.reduce((sum, r) => sum + parseFloat(r.deposit || 0), 0);
        const totalDeductions = this.db.rentals.reduce((sum, r) => sum + parseFloat(r.deduction || 0), 0);
        
        document.getElementById('totalRents').textContent = totalRents;
        document.getElementById('activeRents').textContent = activeRents;
        document.getElementById('returnedRents').textContent = returnedRents;
        document.getElementById('totalRentIncome').textContent = totalRentIncome.toFixed(2);
        document.getElementById('totalDeposits').textContent = totalDeposits.toFixed(2);
        document.getElementById('totalDeductions').textContent = totalDeductions.toFixed(2);
        
        // تقرير المبيعات
        const totalSalesCount = this.db.sales.length;
        const soldDresses = this.db.dresses.filter(d => d.status === 'مباع').length;
        const totalSalesIncome = this.db.sales.reduce((sum, s) => sum + parseFloat(s.amount), 0);
        const avgSalePrice = totalSalesCount > 0 ? totalSalesIncome / totalSalesCount : 0;
        
        document.getElementById('totalSalesCount').textContent = totalSalesCount;
        document.getElementById('soldDresses').textContent = soldDresses;
        document.getElementById('totalSalesIncome').textContent = totalSalesIncome.toFixed(2);
        document.getElementById('avgSalePrice').textContent = avgSalePrice.toFixed(2);
        
        // تقرير المصروفات
        const totalExpenses = this.db.getTotalExpenses();
        const expensesCount = this.db.expenses.length;
        const avgExpense = expensesCount > 0 ? totalExpenses / expensesCount : 0;
        
        document.getElementById('totalExpensesReport').textContent = totalExpenses.toFixed(2);
        document.getElementById('expensesCount').textContent = expensesCount;
        document.getElementById('avgExpense').textContent = avgExpense.toFixed(2);
        
        // الدخل الكلي
        const totalRevenue = totalRentIncome + totalSalesIncome + totalDeductions;
        const totalIncome = totalRevenue - totalExpenses;
        
        document.getElementById('totalRevenue').textContent = totalRevenue.toFixed(2);
        document.getElementById('totalExpOut').textContent = totalExpenses.toFixed(2);
        document.getElementById('totalIncome').textContent = 'صافي الربح: ' + totalIncome.toFixed(2) + ' دينار ليبي';
        
        // تقرير المخزون
        const totalDresses = this.db.dresses.length;
        const availableDresses = this.db.dresses.filter(d => d.status === 'متاح').length;
        const rentedDresses = this.db.dresses.filter(d => d.status === 'مؤجر').length;
        const soldDressesReport = this.db.dresses.filter(d => d.status === 'مباع').length;
        const occupancyRate = totalDresses > 0 ? ((rentedDresses / totalDresses) * 100).toFixed(1) : 0;
        
        document.getElementById('totalDressesReport').textContent = totalDresses;
        document.getElementById('availableDresses').textContent = availableDresses;
        document.getElementById('rentedDressesReport').textContent = rentedDresses;
        document.getElementById('soldDressesReport').textContent = soldDressesReport;
        document.getElementById('occupancyRate').textContent = occupancyRate;
        
        // قيمة المخزون
        const dressesValue = this.db.dresses.reduce((sum, d) => sum + parseFloat(d.cost || 0), 0);
        const equipmentValue = this.db.equipment.reduce((sum, e) => sum + parseFloat(e.cost || 0), 0);
        const totalAssets = dressesValue + equipmentValue;
        
        document.getElementById('dressesValue').textContent = dressesValue.toFixed(2);
        document.getElementById('equipmentValue').textContent = equipmentValue.toFixed(2);
        document.getElementById('totalAssetsReport').textContent = totalAssets.toFixed(2);
        
        // تحليل الأداء
        const roi = totalAssets > 0 ? ((totalIncome / totalAssets) * 100).toFixed(1) : 0;
        const avgRentPrice = totalRents > 0 ? (totalRentIncome / totalRents).toFixed(2) : 0;
        const profitMargin = totalRevenue > 0 ? ((totalIncome / totalRevenue) * 100).toFixed(1) : 0;
        
        document.getElementById('roi').textContent = roi;
        document.getElementById('avgRentPrice').textContent = avgRentPrice;
        document.getElementById('profitMargin').textContent = profitMargin;
        
        // تقرير العملاء
        const totalCustomers = this.db.customers.length;
        const customersWithTransactions = new Set([
            ...this.db.rentals.map(r => r.customerId),
            ...this.db.sales.map(s => s.customerId)
        ]);
        const activeCustomers = customersWithTransactions.size;
        const avgCustomerSpending = activeCustomers > 0 ? (totalRevenue / activeCustomers).toFixed(2) : 0;
        
        document.getElementById('totalCustomersReport').textContent = totalCustomers;
        document.getElementById('activeCustomers').textContent = activeCustomers;
        document.getElementById('avgCustomerSpending').textContent = avgCustomerSpending;
        
        // أفضل العملاء
        this.updateTopCustomers();
        
        // الرسوم البيانية
        this.updateCharts(totalRentIncome, totalSalesIncome, availableDresses, rentedDresses, soldDressesReport);
    }
    
    updateTopCustomers() {
        const customerSpending = {};
        
        this.db.rentals.forEach(r => {
            if (!customerSpending[r.customerId]) {
                customerSpending[r.customerId] = { name: r.customerName, amount: 0 };
            }
            customerSpending[r.customerId].amount += parseFloat(r.amount);
        });
        
        this.db.sales.forEach(s => {
            if (!customerSpending[s.customerId]) {
                customerSpending[s.customerId] = { name: s.customerName, amount: 0 };
            }
            customerSpending[s.customerId].amount += parseFloat(s.amount);
        });
        
        const topCustomers = Object.values(customerSpending)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3);
        
        const container = document.getElementById('topCustomers');
        if (topCustomers.length === 0) {
            container.innerHTML = '<p class="no-data">لا توجد بيانات كافية</p>';
        } else {
            container.innerHTML = topCustomers.map((c, i) => `
                <p>${i + 1}. ${c.name}: <span>${c.amount.toFixed(2)} دينار ليبي</span></p>
            `).join('');
        }
    }
    
    updateCharts(rentIncome, salesIncome, available, rented, sold) {
        const totalRevenue = rentIncome + salesIncome;
        
        if (totalRevenue > 0) {
            const rentPercent = ((rentIncome / totalRevenue) * 100).toFixed(1);
            const salesPercent = ((salesIncome / totalRevenue) * 100).toFixed(1);
            
            document.getElementById('rentBar').style.width = rentPercent + '%';
            document.getElementById('rentBarValue').textContent = rentPercent + '%';
            document.getElementById('salesBar').style.width = salesPercent + '%';
            document.getElementById('salesBarValue').textContent = salesPercent + '%';
        }
        
        document.getElementById('availableCount').textContent = available;
        document.getElementById('rentedCount').textContent = rented;
        document.getElementById('soldCount').textContent = sold;
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.style.display = 'none';
        });
        document.querySelectorAll('form').forEach(form => form.reset());
        this.currentEditId = null;
    }

    // الخزينة
    openExpenseModal() {
        document.getElementById('expenseModal').style.display = 'block';
        document.getElementById('expenseForm').reset();
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('expenseDate').value = today;
    }

    saveExpense(e) {
        e.preventDefault();
        
        const expense = {
            description: document.getElementById('expenseDescription').value,
            amount: document.getElementById('expenseAmount').value,
            date: document.getElementById('expenseDate').value
        };

        this.db.addExpense(expense);
        this.closeAllModals();
        this.renderTreasury();
    }

    renderTreasury() {
        // تحديث الرصيد
        const balance = this.db.getTreasuryBalance();
        document.getElementById('treasuryBalance').textContent = balance.toFixed(2) + ' دينار ليبي';
        
        const totalIncome = this.db.getTotalIncome();
        document.getElementById('totalIncoming').textContent = totalIncome.toFixed(2) + ' دينار ليبي';
        
        const totalExpenses = this.db.getTotalExpenses();
        document.getElementById('totalExpenses').textContent = totalExpenses.toFixed(2) + ' دينار ليبي';

        // تحديث الجدول
        const tbody = document.getElementById('treasuryTableBody');
        
        if (this.db.treasury.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد حركات حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.treasury.map(transaction => `
            <tr>
                <td>${transaction.date}</td>
                <td><span class="status-badge ${transaction.amount > 0 ? 'status-available' : 'status-sold'}">${transaction.type}</span></td>
                <td>${transaction.description}</td>
                <td style="color: ${transaction.amount > 0 ? '#27ae60' : '#e74c3c'}; font-weight: bold;">
                    ${transaction.amount > 0 ? '+' : ''}${transaction.amount.toFixed(2)} دينار ليبي
                </td>
                <td style="font-weight: bold;">${transaction.balance.toFixed(2)} دينار ليبي</td>
            </tr>
        `).join('');
    }

    // إيصال الإيجار
    showRentReceipt(rentalId) {
        const rental = this.db.rentals.find(r => r.id === rentalId);
        if (!rental) return;

        const customer = this.db.customers.find(c => c.id === rental.customerId);
        const dress = this.db.dresses.find(d => d.id === rental.dressId);

        const receiptHtml = `
            <div class="receipt-header">
                <div class="company-name">👗 بوتيك الفساتين</div>
                <h1>إيصال إيجار</h1>
                <p>رقم الإيصال: #${rental.id.slice(-6)}</p>
                <p>التاريخ: ${new Date().toLocaleDateString('ar-EG')}</p>
            </div>

            <div class="receipt-info">
                <div class="info-section">
                    <h3>بيانات العميل</h3>
                    <div class="info-row">
                        <span class="info-label">الاسم:</span>
                        <span class="info-value">${customer.name}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">رقم الهاتف:</span>
                        <span class="info-value">${customer.phone}</span>
                    </div>
                    ${customer.address ? `
                    <div class="info-row">
                        <span class="info-label">العنوان:</span>
                        <span class="info-value">${customer.address}</span>
                    </div>
                    ` : ''}
                </div>

                <div class="info-section">
                    <h3>بيانات الإيجار</h3>
                    <div class="info-row">
                        <span class="info-label">تاريخ الاستلام:</span>
                        <span class="info-value">${rental.startDate}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">تاريخ الإرجاع:</span>
                        <span class="info-value">${rental.endDate}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">الحالة:</span>
                        <span class="info-value">${rental.status}</span>
                    </div>
                </div>
            </div>

            <div class="receipt-items">
                ${dress.image ? `
                <div style="text-align: center; margin-bottom: 20px;">
                    <img src="${dress.image}" alt="${dress.name}" style="max-width: 200px; max-height: 200px; border-radius: 10px; border: 2px solid #e0e0e0;" />
                </div>
                ` : ''}
                <table>
                    <thead>
                        <tr>
                            <th>الفستان</th>
                            <th>المقاس</th>
                            <th>اللون</th>
                            <th>المبلغ</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>${dress.name}</td>
                            <td>${dress.size}</td>
                            <td>${dress.color}</td>
                            <td>${rental.amount} دينار ليبي</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="receipt-total">
                <span class="total-label">إجمالي المبلغ:</span>
                <span class="total-amount">${rental.amount} دينار ليبي</span>
            </div>

            ${rental.notes ? `
            <div style="padding: 15px; background: #f8f9fa; border-radius: 8px; margin-bottom: 20px;">
                <strong>ملاحظات:</strong> ${rental.notes}
            </div>
            ` : ''}

            <div class="receipt-footer">
                <p>شكراً لثقتكم بنا 💖</p>
                <p>بوتيك الفساتين - للإيجار والبيع</p>
            </div>
        `;

        document.getElementById('rentReceiptContent').innerHTML = receiptHtml;
        document.getElementById('rentReceiptModal').style.display = 'block';
    }

    // فاتورة البيع
    showSaleInvoice(saleId) {
        const sale = this.db.sales.find(s => s.id === saleId);
        if (!sale) return;

        const customer = this.db.customers.find(c => c.id === sale.customerId);
        const dress = this.db.dresses.find(d => d.id === sale.dressId);

        const invoiceHtml = `
            <div class="receipt-header">
                <div class="company-name">👗 بوتيك الفساتين</div>
                <h1>فاتورة بيع</h1>
                <p>رقم الفاتورة: #${sale.id.slice(-6)}</p>
                <p>التاريخ: ${sale.date}</p>
            </div>

            <div class="receipt-info">
                <div class="info-section">
                    <h3>بيانات العميل</h3>
                    <div class="info-row">
                        <span class="info-label">الاسم:</span>
                        <span class="info-value">${customer.name}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">رقم الهاتف:</span>
                        <span class="info-value">${customer.phone}</span>
                    </div>
                    ${customer.address ? `
                    <div class="info-row">
                        <span class="info-label">العنوان:</span>
                        <span class="info-value">${customer.address}</span>
                    </div>
                    ` : ''}
                </div>

                <div class="info-section">
                    <h3>معلومات إضافية</h3>
                    <div class="info-row">
                        <span class="info-label">نوع العملية:</span>
                        <span class="info-value">بيع نهائي</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">طريقة الدفع:</span>
                        <span class="info-value">نقدي</span>
                    </div>
                </div>
            </div>

            <div class="receipt-items">
                ${dress.image ? `
                <div style="text-align: center; margin-bottom: 20px;">
                    <img src="${dress.image}" alt="${dress.name}" style="max-width: 200px; max-height: 200px; border-radius: 10px; border: 2px solid #e0e0e0;" />
                </div>
                ` : ''}
                <table>
                    <thead>
                        <tr>
                            <th>الفستان</th>
                            <th>المقاس</th>
                            <th>اللون</th>
                            <th>السعر</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>${dress.name}</td>
                            <td>${dress.size}</td>
                            <td>${dress.color}</td>
                            <td>${sale.amount} دينار ليبي</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="receipt-total">
                <span class="total-label">إجمالي المبلغ المدفوع:</span>
                <span class="total-amount">${sale.amount} دينار ليبي</span>
            </div>

            ${sale.notes ? `
            <div style="padding: 15px; background: #f8f9fa; border-radius: 8px; margin-bottom: 20px;">
                <strong>ملاحظات:</strong> ${sale.notes}
            </div>
            ` : ''}

            <div class="receipt-footer">
                <p>شكراً لثقتكم بنا 💖</p>
                <p>بوتيك الفساتين - للإيجار والبيع</p>
                <p style="margin-top: 10px; font-size: 12px;">هلا بعودتكم دائماً ❤️</p>
            </div>
        `;

        document.getElementById('saleInvoiceContent').innerHTML = invoiceHtml;
        document.getElementById('saleInvoiceModal').style.display = 'block';
    }

    // طباعة الإيصال/الفاتورة
    printReceipt(type) {
        window.print();
    }

    // عرض الصورة بحجم كبير
    showImageModal(imageSrc, imageName) {
        const modal = document.createElement('div');
        modal.className = 'image-modal';
        modal.innerHTML = `
            <span class="image-modal-close" onclick="this.parentElement.remove()">&times;</span>
            <img class="image-modal-content" src="${imageSrc}" alt="${imageName}">
        `;
        document.body.appendChild(modal);
        modal.style.display = 'block';
        
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    // الأصول والتجهيزات
    renderAssets() {
        this.renderDressCosts();
        this.renderEquipment();
        this.updateAssetsSummary();
    }

    updateAssetsSummary() {
        // حساب تكلفة الفساتين
        const dressesCost = this.db.dresses.reduce((sum, dress) => {
            return sum + (parseFloat(dress.cost) || 0);
        }, 0);

        // حساب تكلفة التجهيزات
        const equipmentCost = this.db.equipment.reduce((sum, equip) => {
            return sum + parseFloat(equip.cost);
        }, 0);

        // الإجمالي
        const totalAssets = dressesCost + equipmentCost;

        document.getElementById('totalDressesCost').textContent = dressesCost.toFixed(2) + ' دينار ليبي';
        document.getElementById('totalEquipmentCost').textContent = equipmentCost.toFixed(2) + ' دينار ليبي';
        document.getElementById('totalAssets').textContent = totalAssets.toFixed(2) + ' دينار ليبي';
    }

    renderDressCosts() {
        const tbody = document.getElementById('dressCostsTableBody');
        const dressesWithCost = this.db.dresses.filter(d => d.cost && parseFloat(d.cost) > 0);

        if (dressesWithCost.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد فساتين بتكلفة محددة</td></tr>';
            return;
        }

        tbody.innerHTML = dressesWithCost.map(dress => `
            <tr>
                <td>${dress.name}</td>
                <td>${dress.size}</td>
                <td>${dress.color}</td>
                <td style="font-weight: bold; color: #e74c3c;">${dress.cost} دينار ليبي</td>
                <td>${dress.purchaseDate || '-'}</td>
                <td>
                    <button class="btn btn-info" onclick="app.openDressModal('${dress.id}')">تعديل</button>
                </td>
            </tr>
        `).join('');
    }

    updateDressCosts() {
        // تحديث جميع الفساتين بتاريخ الشراء الحالي إذا لم يكن موجوداً
        const today = new Date().toISOString().split('T')[0];
        this.db.dresses.forEach(dress => {
            if (!dress.purchaseDate && dress.cost) {
                dress.purchaseDate = today;
            }
        });
        this.db.save('dresses', this.db.dresses);
        this.renderDressCosts();
    }

    openEquipmentModal() {
        document.getElementById('equipmentModal').style.display = 'block';
        document.getElementById('equipmentForm').reset();
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('equipmentPurchaseDate').value = today;
    }

    saveEquipment(e) {
        e.preventDefault();
        
        const equipment = {
            name: document.getElementById('equipmentName').value,
            type: document.getElementById('equipmentType').value,
            cost: document.getElementById('equipmentCost').value,
            purchaseDate: document.getElementById('equipmentPurchaseDate').value,
            status: document.getElementById('equipmentStatus').value,
            notes: document.getElementById('equipmentNotes').value
        };

        this.db.addEquipment(equipment);
        this.closeAllModals();
        this.renderAssets();
    }

    renderEquipment() {
        const tbody = document.getElementById('equipmentTableBody');

        if (this.db.equipment.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #95a5a6;">لا توجد تجهيزات حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.equipment.map(equip => `
            <tr>
                <td>${equip.name}</td>
                <td><span class="status-badge status-available">${equip.type}</span></td>
                <td style="font-weight: bold; color: #e74c3c;">${equip.cost} دينار ليبي</td>
                <td>${equip.purchaseDate}</td>
                <td><span class="status-badge status-${equip.status === 'جديد' ? 'available' : equip.status === 'مستعمل' ? 'rented' : 'sold'}">${equip.status}</span></td>
                <td>
                    <button class="btn btn-danger" onclick="app.deleteEquipment('${equip.id}')">حذف</button>
                </td>
            </tr>
        `).join('');
    }

    deleteEquipment(id) {
        if (confirm('هل أنت متأكد من حذف هذا التجهيز؟')) {
            this.db.deleteEquipment(id);
            this.renderAssets();
        }
    }

    // إدارة المستخدمين
    openUserModal(userId = null) {
        this.currentEditId = userId;
        const modal = document.getElementById('userModal');
        const form = document.getElementById('userForm');
        const modalTitle = document.getElementById('userModalTitle');
        
        if (userId) {
            modalTitle.textContent = 'تعديل بيانات مستخدم';
            const user = this.db.users.find(u => u.id === userId);
            document.getElementById('userName').value = user.name;
            document.getElementById('userUsername').value = user.username;
            document.getElementById('userPassword').value = user.password;
            document.getElementById('userRole').value = user.role;
            document.getElementById('userActive').checked = user.active;
        } else {
            modalTitle.textContent = 'إضافة مستخدم جديد';
            form.reset();
        }
        
        modal.style.display = 'block';
    }

    saveUser(e) {
        e.preventDefault();
        
        const user = {
            name: document.getElementById('userName').value,
            username: document.getElementById('userUsername').value,
            password: document.getElementById('userPassword').value,
            role: document.getElementById('userRole').value,
            active: document.getElementById('userActive').checked
        };

        if (this.currentEditId) {
            this.db.updateUser(this.currentEditId, user);
        } else {
            this.db.addUser(user);
        }

        this.closeAllModals();
        this.renderUsers();
    }

    renderUsers() {
        const tbody = document.getElementById('usersTableBody');

        if (this.db.users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px; color: #95a5a6;">لا يوجد مستخدمون حتى الآن</td></tr>';
            return;
        }

        tbody.innerHTML = this.db.users.map(user => `
            <tr>
                <td>${user.name}</td>
                <td>${user.username}</td>
                <td><span class="status-badge status-${user.role === 'admin' ? 'sold' : user.role === 'user' ? 'rented' : 'available'}">${this.db.getRoleText(user.role)}</span></td>
                <td><span class="status-badge status-${user.active ? 'available' : 'sold'}">${user.active ? 'نشط' : 'معطل'}</span></td>
                <td>
                    <button class="btn btn-info" onclick="app.openUserModal('${user.id}')">تعديل</button>
                    ${user.id !== this.currentUser.id ? 
                        `<button class="btn btn-danger" onclick="app.deleteUser('${user.id}')">حذف</button>` : 
                        ''}
                </td>
            </tr>
        `).join('');
    }

    deleteUser(id) {
        if (confirm('هل أنت متأكد من حذف هذا المستخدم؟')) {
            this.db.deleteUser(id);
            this.renderUsers();
        }
    }

    logout() {
        if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
            localStorage.removeItem('currentUser');
            window.location.href = 'login.html';
        }
    }

    printReports() {
        // تحديث جميع التقارير قبل الطباعة
        this.updateReports();
        
        // انتظار قليل لتحديث البيانات في الصفحة
        setTimeout(() => {
            window.print();
        }, 100);
    }

    // إيصالات القبض والدفع
    openReceiptModal(customerId) {
        const modal = document.getElementById('receiptModal');
        this.populateCustomerSelect('receiptCustomer');
        if (customerId) {
            document.getElementById('receiptCustomer').value = customerId;
        }
        modal.style.display = 'block';
    }

    openPaymentModal(customerId) {
        const modal = document.getElementById('paymentModal');
        this.populateCustomerSelect('paymentCustomer');
        if (customerId) {
            document.getElementById('paymentCustomer').value = customerId;
        }
        modal.style.display = 'block';
    }

    openStatementModal(customerId) {
        const customer = this.db.customers.find(c => c.id === customerId);
        if (!customer) return;

        const transactions = this.db.getCustomerTransactions(customerId);
        const balance = customer.balance || 0;

        let html = `
            <div class="statement-header">
                <h3>👗 نظام إدارة البوتيك</h3>
                <p style="color: #7f8c8d;">كشف حساب العميل</p>
            </div>
            
            <div class="statement-info">
                <p><strong>اسم العميل:</strong> ${customer.name}</p>
                <p><strong>رقم الهاتف:</strong> ${customer.phone}</p>
                <p><strong>العنوان:</strong> ${customer.address || '-'}</p>
                <p><strong>التاريخ:</strong> ${new Date().toLocaleDateString('ar-EG')}</p>
            </div>
        `;

        if (transactions.length > 0) {
            html += `
                <table class="statement-table">
                    <thead>
                        <tr>
                            <th>التاريخ</th>
                            <th>البيان</th>
                            <th>دائن</th>
                            <th>مدين</th>
                            <th>الرصيد</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            let runningBalance = 0;
            transactions.forEach(trans => {
                runningBalance += trans.amount;
                html += `
                    <tr>
                        <td>${trans.date}</td>
                        <td>${trans.notes || trans.type}</td>
                        <td class="credit">${trans.amount > 0 ? trans.amount.toFixed(2) : '-'}</td>
                        <td class="debit">${trans.amount < 0 ? Math.abs(trans.amount).toFixed(2) : '-'}</td>
                        <td>${runningBalance.toFixed(2)}</td>
                    </tr>
                `;
            });

            html += `
                    </tbody>
                </table>
            `;
        } else {
            html += '<p style="text-align: center; color: #95a5a6; padding: 40px;">لا توجد حركات لهذا العميل</p>';
        }

        html += `
            <div class="statement-summary">
                <h4>الرصيد الحالي</h4>
                <div class="balance">${balance.toFixed(2)} دينار ليبي</div>
                <p style="margin-top: 10px; font-size: 14px;">${balance > 0 ? 'لنا' : balance < 0 ? 'علينا' : 'متزن'}</p>
            </div>
        `;

        document.getElementById('statementContent').innerHTML = html;
        document.getElementById('statementModal').style.display = 'block';
    }

    printStatement() {
        window.print();
    }

    saveReceipt(e) {
        e.preventDefault();
        
        const customerId = document.getElementById('receiptCustomer').value;
        const amount = parseFloat(document.getElementById('receiptAmount').value);
        const notes = document.getElementById('receiptNotes').value;
        
        const customer = this.db.customers.find(c => c.id === customerId);
        if (!customer) return;

        // إضافة حركة للعميل (قبض = مدين)
        const transaction = {
            customerId: customerId,
            customerName: customer.name,
            type: 'إيصال قبض',
            amount: -amount, // سالب لأنه مدين
            notes: notes
        };
        
        this.db.addCustomerTransaction(transaction);
        
        // إضافة للخزينة
        this.db.addToTreasury('قبض من عميل', `قبض من ${customer.name}: ${notes}`, amount);
        
        this.closeAllModals();
        this.showReceiptPrint(customer, amount, notes, transaction.date);
        this.renderCustomers();
    }

    savePayment(e) {
        e.preventDefault();
        
        const customerId = document.getElementById('paymentCustomer').value;
        const amount = parseFloat(document.getElementById('paymentAmount').value);
        const notes = document.getElementById('paymentNotes').value;
        
        const customer = this.db.customers.find(c => c.id === customerId);
        if (!customer) return;

        // إضافة حركة للعميل (دفع = دائن)
        const transaction = {
            customerId: customerId,
            customerName: customer.name,
            type: 'إيصال دفع',
            amount: amount, // موجب لأنه دائن
            notes: notes
        };
        
        this.db.addCustomerTransaction(transaction);
        
        // خصم من الخزينة
        this.db.addToTreasury('دفع لعميل', `دفع لـ ${customer.name}: ${notes}`, -amount);
        
        this.closeAllModals();
        this.showPaymentPrint(customer, amount, notes, transaction.date);
        this.renderCustomers();
    }

    showReceiptPrint(customer, amount, notes, date) {
        const html = `
            <div class="receipt-header">
                <h2>إيصال قبض</h2>
                <div class="company-name">👗 نظام إدارة البوتيك</div>
            </div>
            
            <div class="receipt-body">
                <div class="receipt-row">
                    <label>رقم الإيصال:</label>
                    <span>#${Date.now().toString().slice(-8)}</span>
                </div>
                <div class="receipt-row">
                    <label>التاريخ:</label>
                    <span>${date}</span>
                </div>
                <div class="receipt-row">
                    <label>استلمنا من السيد/ة:</label>
                    <span>${customer.name}</span>
                </div>
                <div class="receipt-row">
                    <label>رقم الهاتف:</label>
                    <span>${customer.phone}</span>
                </div>
                <div class="receipt-row">
                    <label>البيان:</label>
                    <span>${notes || '-'}</span>
                </div>
            </div>
            
            <div class="receipt-amount">
                <div class="amount-label">المبلغ المقبوض</div>
                <div class="amount-value">${amount.toFixed(2)} دينار ليبي</div>
            </div>
            
            <div class="receipt-footer">
                <div class="receipt-signature">
                    <div>
                        <div class="signature-line">توقيع المستلم</div>
                    </div>
                    <div>
                        <div class="signature-line">توقيع الموظف</div>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('printReceiptContent').innerHTML = html;
        document.getElementById('printReceiptModal').style.display = 'block';
    }

    showPaymentPrint(customer, amount, notes, date) {
        const html = `
            <div class="receipt-header">
                <h2>إيصال دفع</h2>
                <div class="company-name">👗 نظام إدارة البوتيك</div>
            </div>
            
            <div class="receipt-body">
                <div class="receipt-row">
                    <label>رقم الإيصال:</label>
                    <span>#${Date.now().toString().slice(-8)}</span>
                </div>
                <div class="receipt-row">
                    <label>التاريخ:</label>
                    <span>${date}</span>
                </div>
                <div class="receipt-row">
                    <label>دفعنا للسيد/ة:</label>
                    <span>${customer.name}</span>
                </div>
                <div class="receipt-row">
                    <label>رقم الهاتف:</label>
                    <span>${customer.phone}</span>
                </div>
                <div class="receipt-row">
                    <label>البيان:</label>
                    <span>${notes || '-'}</span>
                </div>
            </div>
            
            <div class="receipt-amount">
                <div class="amount-label">المبلغ المدفوع</div>
                <div class="amount-value">${amount.toFixed(2)} دينار ليبي</div>
            </div>
            
            <div class="receipt-footer">
                <div class="receipt-signature">
                    <div>
                        <div class="signature-line">توقيع المستلم</div>
                    </div>
                    <div>
                        <div class="signature-line">توقيع الموظف</div>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('printPaymentContent').innerHTML = html;
        document.getElementById('printPaymentModal').style.display = 'block';
    }
}

// تهيئة التطبيق
let app;
window.addEventListener('DOMContentLoaded', () => {
    app = new BoutiqueApp();
    window.app = app;
});