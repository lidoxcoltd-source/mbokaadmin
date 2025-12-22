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
import AppBlockSettings from './AppBlockSettings.jsx';
import AdminPermissions from './AdminPermissions.jsx';
import './theme.css';
import PrivacyPolicy from './PrivacyPolicy.jsx';
import PrivacyPolicyEditor from './PrivacyPolicyEditor.jsx';
import TermsOfService from './TermsOfService.jsx';
import TermsOfServiceEditor from './TermsOfServiceEditor.jsx';
import ContactInfoEditor from './ContactInfoEditor.jsx';
import BetaTesterSignup from './BetaTesterSignup.jsx';
import BetaTestersAdmin from './BetaTestersAdmin.jsx';
import MobileAppPreview from './MobileAppPreview.jsx';
import SellerProductForm from './SellerProductForm.jsx';
import ManageSellerSubmissions from './ManageSellerSubmissions.jsx';
import ManageSellers from './ManageSellers.jsx';
import SellerDashboard from './SellerDashboard.jsx';
import SellerWelcome from './SellerWelcome.jsx';
import UrlManager from './UrlManager.jsx';
import ManageSellerAccounts from './ManageSellerAccounts.jsx';
import SellerAccountCreation from './SellerAccountCreation.jsx';
import SellerLogin from './SellerLogin.jsx';
import NotificationManagement from './NotificationManagement.jsx';
import ManagePrioritizedCategories from './ManagePrioritizedCategories.jsx';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/terms-of-service" element={<TermsOfService />} />
      <Route path="/beta-signup" element={<BetaTesterSignup />} />
      <Route path="/mobile-home" element={<MobileAppPreview />} />
      <Route path="/seller" element={<SellerWelcome />} />
      <Route path="/seller-create-account" element={<SellerAccountCreation />} />
      <Route path="/seller-login" element={<SellerLogin />} />
      <Route path="/seller-submit" element={<SellerProductForm />} />
      <Route path="/seller-dashboard" element={<SellerDashboard />} />
      <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/products" element={<ManageProducts />} />
        <Route path="/seller-submissions" element={<ManageSellerSubmissions />} />
        <Route path="/manage-sellers" element={<ManageSellers />} />
        <Route path="/seller-accounts" element={<ManageSellerAccounts />} />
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
        <Route path="/notifications" element={<NotificationManagement />} />
        <Route path="/settings/app-block" element={<AppBlockSettings />} />
        <Route path="/settings/admin-permissions" element={<AdminPermissions />} />
        <Route path="/settings/dropdown-titles" element={<ManageDropdownTitlesPage />} />
        <Route path="/settings/privacy-policy" element={<PrivacyPolicyEditor />} />
        <Route path="/settings/terms-of-service" element={<TermsOfServiceEditor />} />
        <Route path="/settings/contact-info" element={<ContactInfoEditor />} />
        <Route path="/settings/beta-testers" element={<BetaTestersAdmin />} />
        <Route path="/settings/url-manager" element={<UrlManager />} />
        <Route path="/settings/prioritized-categories" element={<ManagePrioritizedCategories />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
