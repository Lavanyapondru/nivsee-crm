
import React from "react";
import { Clock, Sparkles } from "lucide-react";

const ComingSoon = ({ title = "This Report" }) => {
  return (
    <div className="coming-soon-container">
      <div className="coming-soon-card">
        <div className="coming-soon-icon">
          <Clock size={34} />
        </div>

        <span className="coming-soon-badge">
          <Sparkles size={14} /> Coming Soon
        </span>

        <h3>{title} Report</h3>

        <p>
          We are working on this report module.
          It will be available soon with detailed insights
          and reporting features.
        </p>

        <div className="coming-soon-progress">
          <span></span>
        </div>

        <small>Under Development</small>
      </div>
    </div>
  );
};

export default ComingSoon;
