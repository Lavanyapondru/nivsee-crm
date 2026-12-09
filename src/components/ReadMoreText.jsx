
import React, { useState } from "react";

const ReadMoreText = ({ text, maxLength = 70 }) => {
  const [expanded, setExpanded] = useState(false);

  if (!text) return "-";

  const isLong = text.length > maxLength;

  return (
    <div className="read-more-cell">
      {expanded || !isLong
        ? text
        : `${text.slice(0, maxLength)}...`}

      {isLong && (
        <button
          type="button"
          className="read-more-btn"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </div>
  );
};

export default ReadMoreText;
