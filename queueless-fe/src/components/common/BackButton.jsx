import { useNavigate } from 'react-router-dom';

import './BackButton.scss';

const BackButton = ({ label = 'Back' }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    navigate(-1);
  };

  return (
    <button type="button" className="back-button" onClick={handleBack}>
      <span className="back-button__icon">←</span>
      <span>{label}</span>
    </button>
  );
};

export default BackButton;
