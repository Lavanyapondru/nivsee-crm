
import { useState } from "react";
import { createPortal } from "react-dom";

const ReadMoreText = ({ text, maxLength = 35 }) => {
  const [showModal, setShowModal] = useState(false);

  if (!text) return "-";

  const content = String(text);
  const isLong = content.length > maxLength;

  return (
    <>
      <div className="read-more-cell">
        <span>
          {isLong
            ? `${content.slice(0, maxLength)}...`
            : content}
        </span>

        {isLong && (
          <button
            type="button"
            className="read-more-btn"
            onClick={() => setShowModal(true)}
          >
            Read more
          </button>
        )}
      </div>

      {showModal &&
        createPortal(
          <div className="task-description-overlay">
            <div className="task-description-modal">
              <div className="task-description-header">
                <h5>Complete Task Description</h5>
                <button onClick={() => setShowModal(false)}>
                  &times;
                </button>
              </div>

              <div className="task-description-content">
                {content}
              </div>

              <div className="task-description-footer">
                <button onClick={() => setShowModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default ReadMoreText;
