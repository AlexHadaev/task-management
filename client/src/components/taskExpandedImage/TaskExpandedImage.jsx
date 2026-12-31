import {useEffect} from "react";

export const TaskExpandedImage = ({ expandedImage, setExpandedImage}) => {

    useEffect(() => {
        if (!expandedImage) return undefined;
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setExpandedImage(null);
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [expandedImage]);

    return expandedImage && (
            <div
                className="task-image-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Просмотр изображения задачи"
                onClick={() => setExpandedImage(null)}
            >
                <button
                    type="button"
                    className="task-image-modal-close"
                    aria-label="Закрыть просмотр"
                    onClick={() => setExpandedImage(null)}
                >×
                </button>
                <img
                    src={expandedImage.src}
                    alt={expandedImage.alt}
                    onClick={(event) => event.stopPropagation()}
                />
            </div>
        )
}