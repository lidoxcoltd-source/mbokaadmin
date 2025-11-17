import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './Layout.jsx';
import Dashboard from './Dashboard.jsx';
import ManageProducts from './ManageProducts.jsx';
import ProductForm from './ProductForm.jsx';
import ManageOrders from './ManageOrders.jsx';
import ManageUsers from './ManageUsers.jsx';
import LoginPage from './LoginPage.jsx';
import UploadMedia from './UploadMedia.jsx';
import PrivateRoute from './routes/PrivateRoute.jsx';
import ManageCategories from './ManageCategories.jsx'; // Import the new component
import ManageHomepageSections from './ManageHomepageSections.jsx';
import CouponsListPage from './CouponsListPage.jsx';
import CreateCouponPage from './CreateCouponPage.jsx';
import CreateAuctionPage from './CreateAuctionPage.jsx';
import ManageAuctionsPage from './ManageAuctionsPage.jsx';
import AuctionGroupDetailPage from './AuctionGroupDetailPage.jsx';
import ManageDropdownTitlesPage from './ManageDropdownTitlesPage.jsx';
import AdminRewardsPage from './AdminRewardsPage.jsx';
import ReportsPage from './ReportsPage.jsx';
import AnnouncementsPage from './AnnouncementsPage.jsx';
import './theme.css';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/products" element={<ManageProducts />} />
        <Route path="/products/new" element={<ProductForm />} />
        <Route path="/products/edit/:productId" element={<ProductForm />} />
        <Route path="/orders" element={<ManageOrders />} />
        <Route path="/categories" element={<ManageCategories />} /> {/* Add the new route */}
        <Route path="/sections" element={<ManageHomepageSections />} />
  <Route path="/coupons" element={<CouponsListPage />} />
  <Route path="/coupons/new" element={<CreateCouponPage />} />
  <Route path="/coupons/edit/:couponId" element={<CreateCouponPage />} />
  <Route path="/auctions" element={<ManageAuctionsPage />} />
  <Route path="/auctions/new" element={<CreateAuctionPage />} />
  <Route path="/auctions/group/:groupName" element={<AuctionGroupDetailPage />} />
        <Route path="/customers" element={<ManageUsers />} />
        <Route path="/media" element={<UploadMedia />} />
        <Route path="/rewards" element={<AdminRewardsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/announcements" element={<AnnouncementsPage />} />
        <Route path="/settings" element={<div className="page-placeholder">Settings</div>} />
        <Route path="/settings/dropdown-titles" element={<ManageDropdownTitlesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
