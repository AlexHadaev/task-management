import {useContext, useState} from "react";
import {Context} from "../../main.jsx";

export const TaskCreateCategory = ({selectedProjectId, selectedProject}) => {
    const {store} = useContext(Context);
    const [newCategoryName, setNewCategoryName] = useState('');

    const submitCategory = async (event) => {
        event.preventDefault();
        if (!selectedProjectId || !newCategoryName.trim()) return;
        const category = await store.createCategory(selectedProjectId, newCategoryName.trim());
        if (category) setNewCategoryName('');
    };
    return selectedProject && (
        <form className="new-category-form" onSubmit={submitCategory}>
            <input
                aria-label="Название новой категории"
                placeholder="Новая категория"
                maxLength={80}
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
            />
            <button type="submit" disabled={!newCategoryName.trim()}>+</button>
        </form>
    )
}