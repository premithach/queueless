import { Outlet } from 'react-router-dom';

import BusinessNavbar from './BusinessNavbar';

const BusinessLayout = () => {
  return (
    <>
      <BusinessNavbar />

      <main className="business-content">
        <Outlet />
      </main>
    </>
  );
};

export default BusinessLayout;
