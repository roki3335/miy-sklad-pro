import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
  Send,
  MapPin,
  History,
  Store,
  ChevronDown,
  Package,
  Layers,
  CheckSquare,
  Square,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/products")({
  component: ProductsPage,
});

const POPULAR_WAREHOUSES = [
  "Головний склад",
  "Київ",
  "Харків",
  "Львів",
  "Дніпро",
  "Одеса",
  "Запоріжжя",
  "Вінниця",
  "Полтава",
  "Кривий Ріг",
  "Миколаїв",
  "Черкаси",
  "Хмельницький",
  "Житомир",
  "Суми",
  "Рівне",
  "Івано-Франківськ",
  "Тернопіль",
  "Луцьк",
  "Чернівці",
  "Чернігів",
  "Кропивницький",
  "Ужгород",
  "Біла Церква",
  "Кременчук",
];

const QUICK_HUBS = [
  "Головний склад",
  "Київ",
  "Харків",
  "Львів",
  "Дніпро",
  "Одеса",
];

interface Product {
  id: number;
  name: string;
  quantity: number;
  barcode: string | null;
  category: string | null;
  price: number;
  expiry_date?: string | null;
  city?: string | null;
}

interface Shipment {
  id: string;
  product_name: string;
  from_city: string;
  to_city: string;
  quantity: number;
  created_at: string;
}

function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasCityColumn, setHasCityColumn] = useState(true);

  const [cities, setCities] = useState<string[]>(POPULAR_WAREHOUSES);
  const [activeCity, setActiveCity] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [isCityMenuOpen, setIsCityMenuOpen] = useState(false);
  const [isAddCityOpen, setIsAddCityOpen] = useState(false);
  const [newCityName, setNewCityName] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"storefront" | "history">("storefront");

  // Выбранные галочками товары для массового или одиночного переноса в другой город
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Форма добавления / редактирования товара
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    quantity: 1,
    barcode: "",
    category: "",
    price: 0,
    expiry_date: "",
    city: "Головний склад",
  });

  // Модальное окно переноса выбранных товаров в другой город
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferToCity, setTransferToCity] = useState<string>("Київ");
  const [transferCustomCity, setTransferCustomCity] = useState<string>("");
  const [transferQuantities, setTransferQuantities] = useState<Record<number, number>>({});
  const [transferInProgress, setTransferInProgress] = useState(false);

  // Быстрое обновление количества
  const [updatingQtyId, setUpdatingQtyId] = useState<number | null>(null);
  const [tempQty, setTempQty] = useState<number>(0);

  // Подтверждение удаления
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const showNotify = (type: "success" | "error", text: string) => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 5000);
  };

  const fetchData = async () => {
    setLoading(true);
    const { data: prodData, error: prodError } = await supabase
      .from("products")
      .select("*")
      .order("id", { ascending: false });

    if (prodError) {
      showNotify("error", "Помилка завантаження товарів: " + prodError.message);
    } else {
      const rawList = (prodData as Product[]) || [];
      if (rawList.length > 0 && !("city" in rawList[0])) {
        setHasCityColumn(false);
      } else {
        setHasCityColumn(true);
      }

      const normalized = rawList.map((item) => ({
        ...item,
        city: item.city && item.city.trim() ? item.city.trim() : "Головний склад",
      }));
      setProducts(normalized);

      const dbCities = normalized.map((p) => p.city as string);
      setCities((prev) => Array.from(new Set([...prev, ...dbCities])));
    }

    const { data: shipData, error: shipError } = await supabase
      .from("shipments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!shipError && shipData) {
      setShipments(shipData as Shipment[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddCustomCity = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCityName.trim();
    if (!trimmed) return;

    if (!cities.includes(trimmed)) {
      setCities((prev) => [...prev, trimmed]);
    }
    setActiveCity(trimmed);
    setSelectedCategory("ALL");
    setActiveTab("storefront");
    setNewCityName("");
    setIsAddCityOpen(false);
    setIsCityMenuOpen(false);
    showNotify("success", `Місто «${trimmed}» додано та відкрито!`);
  };

  const handleOpenAdd = () => {
    const cityToUse = activeCity !== "ALL" ? activeCity : "Головний склад";
    setEditingId(null);
    setFormData({
      name: "",
      quantity: 1,
      barcode: "",
      category: selectedCategory !== "ALL" ? selectedCategory : "",
      price: 0,
      expiry_date: "",
      city: cityToUse,
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingId(product.id);
    setFormData({
      name: product.name,
      quantity: product.quantity,
      barcode: product.barcode || "",
      category: product.category || "",
      price: product.price,
      expiry_date: product.expiry_date || "",
      city: product.city || "Головний склад",
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showNotify("error", "Будь ласка, введіть назву товару");
      return;
    }

    setSaving(true);

    const basePayload = {
      name: formData.name.trim(),
      quantity: Number(formData.quantity) || 0,
      barcode: formData.barcode.trim() || null,
      category: formData.category.trim() || null,
      price: Number(formData.price) || 0,
      expiry_date: formData.expiry_date || null,
    };

    const fullPayload = {
      ...basePayload,
      city: formData.city || "Головний склад",
    };

    if (editingId !== null) {
      let { error } = await supabase
        .from("products")
        .update(fullPayload as never)
        .eq("id", editingId);

      // Если колонки city ещё нет в схеме Supabase — сохраняем базовые поля без ошибки!
      if (error && error.message.toLowerCase().includes("city")) {
        const retry = await supabase
          .from("products")
          .update(basePayload as never)
          .eq("id", editingId);
        error = retry.error;
      }

      if (error) {
        showNotify("error", "Не вдалося оновити товар: " + error.message);
      } else {
        showNotify("success", "Товар успішно оновлено та збережено!");
        setIsFormOpen(false);
        await fetchData();
      }
    } else {
      let { error } = await supabase
        .from("products")
        .insert([fullPayload as never]);

      // Автоматический откат без колонки city, если пользователь ещё не обновил схему БД
      if (error && error.message.toLowerCase().includes("city")) {
        const retry = await supabase
          .from("products")
          .insert([basePayload as never]);
        error = retry.error;
        if (!error) {
          showNotify(
            "success",
            `Товар «${basePayload.name}» збережено! (Щоб запрацював розподіл по містах, натисніть Run у SQL Editor Supabase)`
          );
          setIsFormOpen(false);
          await fetchData();
          setSaving(false);
          return;
        }
      }

      if (error) {
        showNotify("error", "Не вдалося зберегти товар: " + error.message);
      } else {
        showNotify(
          "success",
          `Товар «${fullPayload.name}» збережено у місті ${fullPayload.city}!`
        );
        setIsFormOpen(false);
        await fetchData();
      }
    }
    setSaving(false);
  };

  // Переключение галочки выбора товара
  const toggleSelectProduct = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Открыть окно переноса для одного или нескольких выбранных товаров
  const openTransferForProducts = (itemsToMove: Product[]) => {
    const validItems = itemsToMove.filter((p) => p.quantity > 0);
    if (validItems.length === 0) {
      showNotify("error", "Оберіть хоча б один товар із залишком більше 0 шт.");
      return;
    }

    const initialQtys: Record<number, number> = {};
    validItems.forEach((item) => {
      initialQtys[item.id] = 1;
    });
    setTransferQuantities(initialQtys);

    const firstSourceCity = validItems[0].city || "Головний склад";
    const defaultDest =
      cities.find((c) => c !== firstSourceCity) || "Київ";
    setTransferToCity(defaultDest);
    setTransferCustomCity("");
    setIsTransferModalOpen(true);
  };

  const selectedProductsList = products.filter((p) =>
    selectedIds.includes(p.id)
  );
  const transferProductsList = products.filter(
    (p) => transferQuantities[p.id] !== undefined
  );

  // Подтверждение переноса выбранных товаров в указанный город
  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCity = transferCustomCity.trim() || transferToCity;
    if (!targetCity) {
      showNotify("error", "Вкажіть місто призначення!");
      return;
    }

    setTransferInProgress(true);
    let movedCount = 0;

    for (const item of transferProductsList) {
      const qtyToSend = Number(transferQuantities[item.id]) || 0;
      const sourceCity = item.city || "Головний склад";

      if (qtyToSend <= 0 || qtyToSend > item.quantity) {
        showNotify(
          "error",
          `Невірна кількість для «${item.name}» (доступно ${item.quantity} шт.)`
        );
        setTransferInProgress(false);
        return;
      }

      if (targetCity === sourceCity) {
        showNotify(
          "error",
          `Товар «${item.name}» вже знаходиться у місті ${targetCity}!`
        );
        setTransferInProgress(false);
        return;
      }

      // 1. Уменьшаем остаток в текущем городе
      const remainingQty = item.quantity - qtyToSend;
      const { error: decError } = await supabase
        .from("products")
        .update({ quantity: remainingQty } as never)
        .eq("id", item.id);

      if (decError) {
        showNotify("error", "Помилка списання: " + decError.message);
        setTransferInProgress(false);
        return;
      }

      // 2. Ищем такой же товар в городе назначения или создаём новый
      const existingDest = products.find(
        (p) =>
          (p.city || "Головний склад") === targetCity &&
          p.name.toLowerCase() === item.name.toLowerCase() &&
          (p.expiry_date || "") === (item.expiry_date || "")
      );

      if (existingDest) {
        const { error: incError } = await supabase
          .from("products")
          .update({
            quantity: existingDest.quantity + qtyToSend,
          } as never)
          .eq("id", existingDest.id);

        if (incError) {
          showNotify("error", "Помилка зарахування в місто: " + incError.message);
          setTransferInProgress(false);
          return;
        }
      } else {
        const { error: insError } = await supabase.from("products").insert([
          {
            name: item.name,
            quantity: qtyToSend,
            barcode: item.barcode,
            category: item.category,
            price: item.price,
            expiry_date: item.expiry_date || null,
            city: targetCity,
          } as never,
        ]);

        if (insError) {
          if (insError.message.toLowerCase().includes("city")) {
            // Возвращаем списанное количество, если колонка city ещё не создана
            await supabase
              .from("products")
              .update({ quantity: item.quantity } as never)
              .eq("id", item.id);
            showNotify(
              "error",
              "У базі даних ще немає колонки city! Виконайте SQL-скрипт у Supabase."
            );
          } else {
            showNotify("error", "Помилка перенесення: " + insError.message);
          }
          setTransferInProgress(false);
          return;
        }
      }

      // 3. Пишем в историю отправок
      await supabase.from("shipments").insert([
        {
          product_name: item.name,
          barcode: item.barcode,
          category: item.category,
          price: item.price,
          expiry_date: item.expiry_date || null,
          from_city: sourceCity,
          to_city: targetCity,
          quantity: qtyToSend,
        } as never,
      ]);

      movedCount++;
    }

    if (!cities.includes(targetCity)) {
      setCities((prev) => [...prev, targetCity]);
    }

    showNotify(
      "success",
      `Успішно перенесено позицій (${movedCount}) у м. ${targetCity}!`
    );
    setSelectedIds([]);
    setTransferQuantities({});
    setIsTransferModalOpen(false);
    setTransferInProgress(false);
    await fetchData();
  };

  const handleUpdateQuantity = async (id: number) => {
    const newQty = Math.max(0, Number(tempQty) || 0);
    const { error } = await supabase
      .from("products")
      .update({ quantity: newQty } as never)
      .eq("id", id);

    if (error) {
      showNotify("error", "Помилка оновлення кількості: " + error.message);
    } else {
      showNotify("success", "Кількість товару оновлено!");
      setUpdatingQtyId(null);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, quantity: newQty } : item
        )
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", deleteTarget.id);

    if (error) {
      showNotify("error", "Помилка при видаленні: " + error.message);
    } else {
      showNotify("success", `Товар «${deleteTarget.name}» успішно видалено!`);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    }
    setDeleteTarget(null);
  };

  const productsInActiveCity = products.filter(
    (p) => activeCity === "ALL" || (p.city || "Головний склад") === activeCity
  );

  const availableCategories = Array.from(
    new Set(
      productsInActiveCity.map((p) =>
        p.category && p.category.trim() ? p.category.trim() : "Без категорії"
      )
    )
  );

  const filteredProducts = productsInActiveCity.filter((p) => {
    const itemCat =
      p.category && p.category.trim() ? p.category.trim() : "Без категорії";
    const matchesCategory =
      selectedCategory === "ALL" || itemCat === selectedCategory;
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode &&
        p.barcode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      itemCat.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const totalItemsInView = filteredProducts.reduce(
    (sum, p) => sum + p.quantity,
    0
  );
  const totalValueInView = filteredProducts.reduce(
    (sum, p) => sum + p.price * p.quantity,
    0
  );

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-white font-medium max-w-md ${
            notification.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span className="text-sm">{notification.text}</span>
        </div>
      )}

      {/* Верхняя панель: Выбор города + Кнопка Товари в городе + Добавить товар */}
      <div className="bg-card border rounded-2xl p-4 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Кнопка выбора города */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsCityMenuOpen(!isCityMenuOpen)}
                className="inline-flex items-center gap-2.5 bg-primary text-primary-foreground hover:opacity-95 px-5 py-3 rounded-xl font-semibold shadow-sm transition cursor-pointer text-sm md:text-base"
              >
                <Store className="w-5 h-5" />
                <span>
                  {activeCity === "ALL"
                    ? "Обрати місто (Усі склади)"
                    : `Місто: ${activeCity}`}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    isCityMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isCityMenuOpen && (
                <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-card border rounded-2xl shadow-2xl z-40 p-3 space-y-3">
                  <div className="flex items-center justify-between border-b pb-2 px-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Оберіть місто України
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCityMenuOpen(false)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveCity("ALL");
                      setSelectedCategory("ALL");
                      setActiveTab("storefront");
                      setIsCityMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeCity === "ALL"
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Package className="w-4 h-4" />
                      Усі міста України (Усі товари)
                    </span>
                    <span className="text-xs opacity-80">
                      {products.reduce((s, p) => s + p.quantity, 0)} шт.
                    </span>
                  </button>

                  <div className="max-h-64 overflow-y-auto grid grid-cols-2 gap-1.5 pr-1">
                    {cities.map((city) => {
                      const count = products
                        .filter((p) => (p.city || "Головний склад") === city)
                        .reduce((s, p) => s + p.quantity, 0);
                      const isSelected = activeCity === city;
                      return (
                        <button
                          key={city}
                          type="button"
                          onClick={() => {
                            setActiveCity(city);
                            setSelectedCategory("ALL");
                            setActiveTab("storefront");
                            setIsCityMenuOpen(false);
                          }}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition cursor-pointer ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : count > 0
                              ? "bg-emerald-500/10 text-foreground hover:bg-emerald-500/20 border border-emerald-500/20"
                              : "hover:bg-muted text-muted-foreground"
                          }`}
                        >
                          <span className="truncate pr-1">{city}</span>
                          {count > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-emerald-600 text-white"
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t pt-2">
                    {isAddCityOpen ? (
                      <form onSubmit={handleAddCustomCity} className="flex gap-1.5">
                        <input
                          type="text"
                          value={newCityName}
                          onChange={(e) => setNewCityName(e.target.value)}
                          placeholder="Введіть назву міста..."
                          autoFocus
                          className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs bg-background"
                        />
                        <button
                          type="submit"
                          className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-emerald-700"
                        >
                          Додати
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsAddCityOpen(true)}
                        className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-primary hover:bg-primary/10 py-2 rounded-lg transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Додати своє місто / склад
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Кнопка "Товари" выбранного города (показывает наличие именно в этом городе) */}
            <button
              type="button"
              onClick={() => setActiveTab("storefront")}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                activeTab === "storefront"
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-background hover:bg-muted text-foreground"
              }`}
            >
              <Package className="w-4 h-4" />
              <span>
                {activeCity === "ALL"
                  ? `Усі товари (${productsInActiveCity.length})`
                  : `Товари в м. ${activeCity} (${productsInActiveCity.length})`}
              </span>
            </button>
          </div>

          {/* Кнопка Добавить товар */}
          <div className="flex flex-wrap items-center gap-2.5">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => openTransferForProducts(selectedProductsList)}
                className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-semibold shadow-sm transition cursor-pointer text-sm animate-pulse"
              >
                <Send className="w-4 h-4" />
                Перенести обрані ({selectedIds.length}) у місто
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-sm transition cursor-pointer text-sm"
            >
              <Plus className="w-5 h-5" />
              {activeCity === "ALL"
                ? "Додати товар"
                : `Додати товар у м. ${activeCity}`}
            </button>
          </div>
        </div>

        {/* Быстрые кнопки популярных складов */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t">
          <span className="text-xs text-muted-foreground mr-1 font-medium">
            Швидкий вибір міста:
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveCity("ALL");
              setSelectedCategory("ALL");
              setActiveTab("storefront");
            }}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
              activeCity === "ALL"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background hover:bg-muted"
            }`}
          >
            Усі міста ({products.reduce((s, p) => s + p.quantity, 0)} шт.)
          </button>
          {QUICK_HUBS.map((hub) => {
            const count = products
              .filter((p) => (p.city || "Головний склад") === hub)
              .reduce((s, p) => s + p.quantity, 0);
            return (
              <button
                key={hub}
                type="button"
                onClick={() => {
                  setActiveCity(hub);
                  setSelectedCategory("ALL");
                  setActiveTab("storefront");
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                  activeCity === hub
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-muted"
                }`}
              >
                {hub} ({count} шт.)
              </button>
            );
          })}
        </div>

        {/* Наличие по категориям внутри выбранного города */}
        {activeTab === "storefront" && productsInActiveCity.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t">
            <span className="text-xs text-muted-foreground mr-1 font-medium inline-flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              Категорії {activeCity === "ALL" ? "(усі міста)" : `у м. ${activeCity}`}:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                selectedCategory === "ALL"
                  ? "bg-emerald-600 text-white"
                  : "bg-muted hover:bg-muted/80 text-foreground"
              }`}
            >
              Усі ({productsInActiveCity.reduce((s, p) => s + p.quantity, 0)} шт.)
            </button>
            {availableCategories.map((cat) => {
              const catQty = productsInActiveCity
                .filter(
                  (p) =>
                    (p.category && p.category.trim()
                      ? p.category.trim()
                      : "Без категорії") === cat
                )
                .reduce((s, p) => s + p.quantity, 0);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-emerald-600 text-white"
                      : "bg-muted hover:bg-muted/80 text-foreground"
                  }`}
                >
                  {cat} ({catQty} шт.)
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-sm">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-muted-foreground">
              Позицій:{" "}
              <strong className="text-foreground">{filteredProducts.length}</strong>
            </span>
            <span className="text-muted-foreground">
              Наявність:{" "}
              <strong className="text-foreground">{totalItemsInView} шт.</strong>
            </span>
            <span className="text-muted-foreground">
              Вартість:{" "}
              <strong className="text-emerald-600">
                {totalValueInView.toLocaleString("uk-UA")} грн
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {filteredProducts.length > 0 && activeTab === "storefront" && (
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.length === filteredProducts.length) {
                    setSelectedIds([]);
                  } else {
                    setSelectedIds(filteredProducts.map((p) => p.id));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border hover:bg-muted transition cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                {selectedIds.length === filteredProducts.length
                  ? "Зняти виділення"
                  : "Обрати всі для переносу"}
              </button>
            )}

            <button
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "history"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/80"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Історія переміщень ({shipments.length})
            </button>
          </div>
        </div>
      </div>

      {/* Плавающая панель снизу, когда выбраны товары галочками */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-indigo-700 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex flex-wrap items-center gap-4 border border-indigo-400">
          <span className="text-sm font-semibold">
            Обрано товарів: {selectedIds.length}
          </span>
          <button
            type="button"
            onClick={() => openTransferForProducts(selectedProductsList)}
            className="inline-flex items-center gap-2 bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-1.5 rounded-xl text-sm font-bold shadow transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Перенести в інше місто
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-xs text-indigo-200 hover:text-white underline cursor-pointer"
          >
            Скасувати
          </button>
        </div>
      )}

      {activeTab === "storefront" ? (
        <>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeCity === "ALL"
                  ? "Пошук товару за назвою, штрихкодом або категорією..."
                  : `Пошук товару у м. ${activeCity}...`
              }
              className="w-full pl-10 pr-4 py-2.5 border rounded-xl bg-card text-sm shadow-sm"
            />
          </div>

          {/* Форма добавления / редактирования товара */}
          {isFormOpen && (
            <form
              onSubmit={handleSave}
              className="bg-card border-2 border-primary/20 rounded-2xl p-5 md:p-6 shadow-lg space-y-5"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  {editingId !== null
                    ? `Редагувати товар (${formData.city})`
                    : `Додати товар (${formData.city})`}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="text-muted-foreground hover:text-foreground p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    1. Назва товару *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Наприклад: Крем зволожуючий"
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    2. Кількість (шт.) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        quantity: Number(e.target.value),
                      })
                    }
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    3. Штрихкод
                  </label>
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={(e) =>
                      setFormData({ ...formData, barcode: e.target.value })
                    }
                    placeholder="4820000000000"
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    4. Категорія
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                    placeholder="Догляд за шкірою"
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    5. Ціна товару (грн) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.price}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        price: Number(e.target.value),
                      })
                    }
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    6. Термін придатності до
                  </label>
                  <input
                    type="date"
                    value={formData.expiry_date}
                    onChange={(e) =>
                      setFormData({ ...formData, expiry_date: e.target.value })
                    }
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5">
                    7. Місто / Склад *
                  </label>
                  <select
                    value={formData.city}
                    onChange={(e) =>
                      setFormData({ ...formData, city: e.target.value })
                    }
                    className="w-full border rounded-lg px-3 py-2 bg-background text-sm font-medium"
                  >
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-muted"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Збереження..." : "Зберегти"}
                </button>
              </div>
            </form>
          )}

          {/* Карточки товаров с выбором галочкой и кнопкой переноса */}
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">
              Завантаження товарів...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed rounded-2xl bg-card/50 space-y-4">
              <Store className="w-12 h-12 mx-auto text-muted-foreground/50" />
              <div className="space-y-1">
                <h3 className="text-lg font-semibold">
                  {activeCity === "ALL"
                    ? "На складі поки немає товарів"
                    : `У місті «${activeCity}» поки немає товарів`}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Додайте новий товар або перенесіть його сюди з іншого міста.
                </p>
              </div>
              <button
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {activeCity === "ALL"
                  ? "Додати перший товар"
                  : `Додати товар у м. ${activeCity}`}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((item) => {
                const isExpired =
                  item.expiry_date && new Date(item.expiry_date) < new Date();
                const isChecked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`bg-card border-2 rounded-2xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 ${
                      isChecked
                        ? "border-indigo-500 bg-indigo-500/5"
                        : "border-border"
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Верхняя строка карточки: Чекбокс выбора + Город + Категория */}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSelectProduct(item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-5 h-5 text-indigo-600" />
                          ) : (
                            <Square className="w-5 h-5 text-muted-foreground" />
                          )}
                          <span>{isChecked ? "Обрано" : "Обрати"}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCity(item.city || "Головний склад");
                              setSelectedCategory("ALL");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                          >
                            <MapPin className="w-3 h-3" />
                            {item.city || "Головний склад"}
                          </button>
                          {item.category && (
                            <button
                              type="button"
                              onClick={() => setSelectedCategory(item.category!)}
                              className="text-xs text-muted-foreground bg-muted hover:bg-muted/80 px-2 py-1 rounded-lg cursor-pointer"
                            >
                              {item.category}
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-bold text-lg leading-snug">
                          {item.name}
                        </h3>
                        <div className="text-xl font-extrabold text-emerald-600 mt-1">
                          {item.price} грн
                        </div>
                      </div>

                      <div className="text-xs space-y-1.5 pt-2 border-t text-muted-foreground">
                        <div className="flex justify-between">
                          <span>Штрихкод:</span>
                          <span className="font-mono text-foreground">
                            {item.barcode || "—"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span>Термін придатності:</span>
                          {item.expiry_date ? (
                            <span
                              className={`px-2 py-0.5 rounded font-medium ${
                                isExpired
                                  ? "bg-red-100 text-red-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {new Date(item.expiry_date).toLocaleDateString(
                                "uk-UA"
                              )}
                              {isExpired ? " (!)" : ""}
                            </span>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>

                      <div className="bg-muted/40 p-3 rounded-xl flex items-center justify-between">
                        {updatingQtyId === item.id ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="number"
                              min="0"
                              value={tempQty}
                              onChange={(e) =>
                                setTempQty(Number(e.target.value))
                              }
                              className="w-20 border rounded-lg px-2.5 py-1 text-sm bg-background font-semibold"
                            />
                            <button
                              onClick={() => handleUpdateQuantity(item.id)}
                              className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-xs font-medium hover:bg-emerald-700 cursor-pointer"
                            >
                              Зберегти
                            </button>
                            <button
                              onClick={() => setUpdatingQtyId(null)}
                              className="text-muted-foreground hover:text-foreground p-1 ml-auto"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div>
                              <span className="text-xs text-muted-foreground block">
                                В наявності ({item.city || "Головний склад"}):
                              </span>
                              <span className="text-base font-bold">
                                {item.quantity} шт.
                              </span>
                            </div>
                            <button
                              onClick={() => {
                                setUpdatingQtyId(item.id);
                                setTempQty(item.quantity);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              Оновити кількість
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Кнопки действий внизу карточки */}
                    <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2">
                      {item.quantity > 0 ? (
                        <button
                          onClick={() => openTransferForProducts([item])}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 px-3 py-2 rounded-lg transition cursor-pointer shadow-sm"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Перенести в місто
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Немає в наявності
                        </span>
                      )}

                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:bg-amber-50 px-2.5 py-2 rounded-lg transition cursor-pointer"
                          title="Редагувати"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Редагувати
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:bg-red-50 px-2.5 py-2 rounded-lg transition cursor-pointer"
                          title="Видалити"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="border rounded-2xl overflow-hidden bg-card shadow-sm">
          {shipments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Історія переміщень поки порожня. Оберіть товари та натисніть «Перенести в місто».
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b text-muted-foreground font-medium">
                    <th className="p-3.5">Дата переміщення</th>
                    <th className="p-3.5">Товар</th>
                    <th className="p-3.5">Звідки</th>
                    <th className="p-3.5">Куди (Місто)</th>
                    <th className="p-3.5">Кількість</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {shipments.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="p-3.5 text-muted-foreground">
                        {new Date(s.created_at).toLocaleString("uk-UA")}
                      </td>
                      <td className="p-3.5 font-medium">{s.product_name}</td>
                      <td className="p-3.5">{s.from_city}</td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <MapPin className="w-3 h-3" />
                          {s.to_city}
                        </span>
                      </td>
                      <td className="p-3.5 font-semibold">{s.quantity} шт.</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Окно переноса выбранных товаров в любой город */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmTransfer}
            className="bg-card border rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Send className="w-5 h-5 text-indigo-600" />
                Перенести обрані товари в місто
              </h3>
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Список выбранных товаров с выбором количества для каждого */}
            <div className="space-y-2.5">
              <label className="block text-sm font-medium">
                1. Обрані товари та кількість для переносу:
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {transferProductsList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 bg-muted/40 p-3 rounded-xl border"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <span>Звідки: {item.city || "Головний склад"}</span>
                        <ArrowRight className="w-3 h-3" />
                        <span>Доступно: {item.quantity} шт.</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="1"
                        max={item.quantity}
                        required
                        value={transferQuantities[item.id] ?? 1}
                        onChange={(e) =>
                          setTransferQuantities((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                        className="w-20 border rounded-lg px-2.5 py-1.5 bg-background text-sm font-semibold text-center"
                      />
                      <span className="text-xs text-muted-foreground">шт.</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Выбор города назначения (из списка или вписать вручную любой город) */}
            <div className="space-y-2">
              <label className="block text-sm font-medium">
                2. Оберіть місто призначення зі списку:
              </label>
              <select
                value={transferToCity}
                onChange={(e) => setTransferToCity(e.target.value)}
                disabled={Boolean(transferCustomCity.trim())}
                className="w-full border rounded-lg px-3 py-2 bg-background text-sm font-medium disabled:opacity-50"
              >
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>

              <div className="pt-1">
                <label className="block text-xs text-muted-foreground mb-1">
                  Або впишіть будь-яке інше місто / точку вручну:
                </label>
                <input
                  type="text"
                  value={transferCustomCity}
                  onChange={(e) => setTransferCustomCity(e.target.value)}
                  placeholder="Наприклад: Буча, Ірпінь, Бровари, Мукачево..."
                  className="w-full border rounded-lg px-3 py-2 bg-background text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t">
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-muted"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={transferInProgress}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {transferInProgress ? "Перенесення..." : "Підтвердити перенос"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card border rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-semibold">Підтвердження видалення</h3>
            <p className="text-sm text-muted-foreground">
              Ви дійсно хочете видалити товар{" "}
              <strong className="text-foreground">«{deleteTarget.name}»</strong>{" "}
              (місто: {deleteTarget.city || "Головний склад"}) зі складу?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-muted"
              >
                Скасувати
              </button>
              <button
                onClick={handleConfirmDelete}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
              >
                Так, видалити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
