const express = require("express");
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const Budget = require("../models/Budget");
const auth = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/add-expense", auth, async (req, res) => {
  try {
    const { budgetId, category, amount, description } = req.body;
    const numericAmount = Number(amount);

    if (!budgetId || !mongoose.Types.ObjectId.isValid(budgetId)) {
      return res.status(400).json({ message: "Valid budgetId is required." });
    }

    if (!category || typeof category !== "string" || !category.trim()) {
      return res.status(400).json({ message: "Category is required." });
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res
        .status(400)
        .json({ message: "Amount must be a positive number." });
    }

    // Verify the budget exists and belongs to the authenticated user
    const existingBudget = await Budget.findOne({
      _id: budgetId,
      userId: req.user.id,
    });

    if (!existingBudget) {
      return res.status(404).json({ message: "Budget not found." });
    }

    const expense = new Expense({
      userId: req.user.id,
      budgetId,
      category: category.trim(),
      amount: numericAmount,
      description: typeof description === "string" ? description.trim() : "",
    });

    await expense.save();

    // Atomically decrement remainingBudget to prevent race conditions
    const updatedBudget = await Budget.findOneAndUpdate(
      { _id: budgetId, userId: req.user.id },
      { $inc: { remainingBudget: -numericAmount } },
      { new: true }
    );

    const remaining = updatedBudget ? updatedBudget.remainingBudget : 0;
    const budgetExceeded = remaining < 0;

    return res.status(201).json({
      message: budgetExceeded
        ? "Expense added, but budget has been exceeded."
        : "Expense added.",
      remaining,
      budgetExceeded,
      expense,
    });
  } catch (err) {
    console.error("Error adding expense:", err);
    return res
      .status(500)
      .json({ message: "Failed to add expense. Please try again." });
  }
});

module.exports = router;