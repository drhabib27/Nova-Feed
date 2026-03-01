// Data Layer: Common Feed Ingredients based on NRC/INRA
const ingredients = [
    { id: 'corn', name: 'Yellow Corn', dm: 88, me_poultry: 3350, me_swine: 3420, cp: 8.5, cf: 2.2, calcium: 0.02, phos_avail: 0.08, lysine: 0.26, price: 0.25 },
    { id: 'sbm', name: 'Soybean Meal (48%)', dm: 90, me_poultry: 2440, me_swine: 3380, cp: 48.0, cf: 3.5, calcium: 0.27, phos_avail: 0.20, lysine: 3.02, price: 0.45 },
    { id: 'wheat_bran', name: 'Wheat Bran', dm: 89, me_poultry: 1300, me_swine: 2200, cp: 15.7, cf: 11.0, calcium: 0.14, phos_avail: 0.35, lysine: 0.60, price: 0.18 },
    { id: 'fish_meal', name: 'Fish Meal (60%)', dm: 92, me_poultry: 2820, me_swine: 3100, cp: 60.0, cf: 1.0, calcium: 5.00, phos_avail: 3.00, lysine: 4.50, price: 0.95 },
    { id: 'limestone', name: 'Limestone', dm: 99, me_poultry: 0, me_swine: 0, cp: 0, cf: 0, calcium: 38.0, phos_avail: 0, lysine: 0, price: 0.05 },
    { id: 'dcp', name: 'Dicalcium Phosphate', dm: 97, me_poultry: 0, me_swine: 0, cp: 0, cf: 0, calcium: 21.0, phos_avail: 18.5, lysine: 0, price: 0.35 },
    { id: 'oil', name: 'Vegetable Oil', dm: 99, me_poultry: 8800, me_swine: 8400, cp: 0, cf: 0, calcium: 0, phos_avail: 0, lysine: 0, price: 1.10 }
];

// Requirements Templates
const requirements = {
    broiler_starter: {
        name: 'Broiler Starter (0-10 days)',
        nutrients: {
            me_poultry: { min: 3000, max: 3100 },
            cp: { min: 23.0 },
            calcium: { min: 1.0, max: 1.1 },
            phos_avail: { min: 0.45 },
            lysine: { min: 1.44 }
        }
    },
    layer_phase1: {
        name: 'Layer Phase 1 (Peak Production)',
        nutrients: {
            me_poultry: { min: 2750, max: 2850 },
            cp: { min: 17.5 },
            calcium: { min: 3.8, max: 4.2 },
            phos_avail: { min: 0.40 },
            lysine: { min: 0.90 }
        }
    }
};

// Formulation Engine functions
function formulateFeed(selectedIngredients, constraints) {
    if (!solver) {
        console.error("Solver not loaded");
        return null;
    }

    const model = {
        optimize: "cost",
        opType: "min",
        constraints: {},
        variables: {}
    };

    // Add total percentage constraint (must sum to 100%)
    model.constraints.total_weight = { equal: 100 };

    // Dynamic constraints based on requirements
    Object.keys(constraints).forEach(nutrient => {
        const value = constraints[nutrient];
        if (value.min !== undefined) {
            // We multiply by 100 because variable units are percentages (0-100)
            model.constraints[nutrient] = { min: value.min * 100 };
        }
        if (value.max !== undefined) {
            model.constraints[nutrient] = model.constraints[nutrient] || {};
            model.constraints[nutrient].max = value.max * 100;
        }
    });

    // Add variables (ingredients)
    selectedIngredients.forEach(ing => {
        const variable = {
            cost: ing.price,
            total_weight: 1
        };

        // Map ingredient attributes to constraints
        Object.keys(ing).forEach(key => {
            if (typeof ing[key] === 'number' && key !== 'price') {
                variable[key] = ing[key];
            }
        });

        model.variables[ing.id] = variable;
    });

    return solver.Solve(model);
}

// Global UI State
let currentFormula = null;
let ingredientChoices = ingredients.map(i => i.id);
let nutrientValues = {
    me_poultry: 3000,
    cp: 21,
    calcium: 1.0,
    phos_avail: 0.45,
    lysine: 1.2
};

// UI Rendering Functions
function renderIngredients() {
    const list = document.getElementById('ingredients-list');
    list.innerHTML = ingredients.map(ing => `
        <div class="glass-card" style="padding: 1rem; display: flex; justify-content: space-between; align-items: center; border-radius: 0.75rem;">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
                <input type="checkbox" id="check-${ing.id}" ${ingredientChoices.includes(ing.id) ? 'checked' : ''} onchange="toggleIngredient('${ing.id}')" style="width: 1.1rem; height: 1.1rem; accent-color: var(--primary);">
                <label for="check-${ing.id}" style="font-weight: 500; cursor: pointer;">${ing.name}</label>
            </div>
            <span style="font-size: 0.85rem; color: var(--text-secondary);">$${ing.price.toFixed(2)}/kg</span>
        </div>
    `).join('');
}

function renderRequirements() {
    const list = document.getElementById('requirements-list');
    const nutrients = [
        { id: 'me_poultry', name: 'Metabolizable Energy (kcal/kg)', step: 50 },
        { id: 'cp', name: 'Crude Protein (%)', step: 0.5 },
        { id: 'calcium', name: 'Calcium (%)', step: 0.1 },
        { id: 'phos_avail', name: 'Available Phos. (%)', step: 0.05 },
        { id: 'lysine', name: 'Lysine (%)', step: 0.05 }
    ];

    list.innerHTML = nutrients.map(n => `
        <div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                <label style="font-size: 0.85rem; font-weight: 500;">${n.name}</label>
                <input type="number" id="num-${n.id}" value="${nutrientValues[n.id]}" step="${n.step}" onchange="updateNutrient('${n.id}', this.value)" class="glass" style="width: 80px; text-align: right; background: var(--surface); color: white; border: none; padding: 0.25rem 0.5rem; border-radius: 0.25rem;">
            </div>
            <input type="range" id="range-${n.id}" value="${nutrientValues[n.id]}" min="${n.id === 'me_poultry' ? 1000 : 0}" max="${n.id === 'me_poultry' ? 4000 : 50}" step="${n.step}" oninput="updateNutrient('${n.id}', this.value)" style="width: 100%; accent-color: var(--secondary);">
        </div>
    `).join('');
}

function updateRequirementsUI() {
    Object.keys(nutrientValues).forEach(id => {
        const numInput = document.getElementById(`num-${id}`);
        const rangeInput = document.getElementById(`range-${id}`);
        if (numInput) numInput.value = nutrientValues[id];
        if (rangeInput) rangeInput.value = nutrientValues[id];
    });
}


// State Management
function toggleIngredient(id) {
    if (ingredientChoices.includes(id)) {
        ingredientChoices = ingredientChoices.filter(i => i !== id);
    } else {
        ingredientChoices.push(id);
    }
}

function updateNutrient(id, val) {
    nutrientValues[id] = parseFloat(val);
    updateRequirementsUI(); // Update values without losing focus
}

function handleFormulate() {
    const selected = ingredients.filter(i => ingredientChoices.includes(i)); // This logic is wrong, need to fix
    // Correction:
    const activeIngredients = ingredients.filter(i => ingredientChoices.includes(i.id));

    // Create constraints object expected by solver
    const constraints = {};
    Object.keys(nutrientValues).forEach(key => {
        constraints[key] = { min: nutrientValues[key] };
    });

    const result = formulateFeed(activeIngredients, constraints);
    displayResults(result, activeIngredients);
}

function displayResults(result, activeIngredients) {
    const resultsDiv = document.getElementById('results');
    const formulaList = document.getElementById('formula-result');

    resultsDiv.style.display = 'block';
    resultsDiv.scrollIntoView({ behavior: 'smooth' });

    if (!result.feasible) {
        formulaList.innerHTML = `<p style="color: #ef4444; font-weight: 600;">Infeasible Solution. Please adjust requirements or select more ingredients.</p>`;
        return;
    }

    let html = '';
    Object.keys(result).forEach(key => {
        if (key !== 'feasible' && key !== 'result' && key !== 'bounded') {
            const ingredient = activeIngredients.find(i => i.id === key);
            if (ingredient && result[key] > 0) {
                html += `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; border-bottom: 1px solid var(--border);">
                        <span>${ingredient.name}</span>
                        <span style="font-weight: 700; color: var(--primary);">${result[key].toFixed(2)}%</span>
                    </div>
                `;
            }
        }
    });

    html += `
        <div style="margin-top: 1rem; padding: 1rem; background: rgba(16, 185, 129, 0.1); border-radius: 0.5rem; display: flex; justify-content: space-between;">
            <span style="font-weight: 600;">Optimal Cost</span>
            <span style="font-weight: 700; color: var(--secondary);">$${result.result.toFixed(2)} / 100kg</span>
        </div>
    `;

    formulaList.innerHTML = html;
    updateChart(result, activeIngredients);
}

let myChart = null;
function updateChart(result, activeIngredients) {
    const ctx = document.getElementById('nutrient-chart').getContext('2d');

    // Calculate actual nutrient levels in the result
    const actuals = {};
    ['me_poultry', 'cp', 'calcium', 'phos_avail', 'lysine'].forEach(n => actuals[n] = 0);

    Object.keys(result).forEach(key => {
        const ingredient = activeIngredients.find(i => i.id === key);
        if (ingredient) {
            const p = result[key] / 100; // proportion
            Object.keys(actuals).forEach(n => {
                actuals[n] += (ingredient[n] || 0) * p * 100; // back to original scale
            });
        }
    });

    const labels = ['Energy', 'Protein', 'Calcium', 'Phos', 'Lysine'];
    const dataActual = Object.values(actuals);
    const dataTarget = Object.values(nutrientValues);

    if (myChart) myChart.destroy();

    myChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Result',
                    data: dataActual,
                    backgroundColor: 'rgba(37, 99, 235, 0.8)',
                    borderRadius: 4
                },
                {
                    label: 'Requirement',
                    data: dataTarget,
                    backgroundColor: 'rgba(16, 185, 129, 0.3)',
                    borderColor: 'rgba(16, 185, 129, 1)',
                    borderWidth: 1,
                    type: 'line'
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: { display: false } // Auto scale, hide axis for cleaner look
            },
            plugins: {
                legend: { labels: { color: '#94a3b8' } }
            }
        }
    });
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    console.log("NovaFeed Initialized");
    renderIngredients();
    renderRequirements();

    document.getElementById('formulate-btn').addEventListener('click', handleFormulate);

    document.getElementById('template-select').addEventListener('change', (e) => {
        const template = requirements[e.target.value];
        if (template) {
            Object.keys(template.nutrients).forEach(n => {
                nutrientValues[n] = template.nutrients[n].min;
            });
            updateRequirementsUI();
        }
    });


    lucide.createIcons();
});
