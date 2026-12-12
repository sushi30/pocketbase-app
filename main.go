package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"github.com/go-chi/chi/v5"
	"log"
	"net/http"
	"os"

	"ganigeorgiev.com/pocketbase/pocketbase"
	"ganigeorgiev.com/pocketbase/pocketbase/apis"
	"ganigeorgiev.com/pocketbase/pocketbase/core"
	_ "todo-template/migrations"
)

// @title Todo custom actions API
// @version 1.0
// @description Custom actions served alongside PocketBase collection endpoints.
// @BasePath /
//go:generate go run github.com/swaggo/swag/cmd/swag@v1.16.6 init --generalInfo main.go --output docs --outputTypes json

//go:embed docs/swagger.json
var swaggerJSON []byte

type authContextKey struct{}

// ClearCompletedResponse is the action's wire contract, defined beside its handler.
type ClearCompletedResponse struct {
	Deleted int `json:"deleted"`
}

func main() {
	app := pocketbase.New()
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		// Publish only the fields needed by the UI, never the administrative collection API.
		e.Router.GET("/api/ui/todos", func(e *core.RequestEvent) error {
			c, err := e.App.FindCollectionByNameOrId("todos")
			if err != nil {
				return err
			}
			fields := []map[string]any{}
			for _, f := range c.Fields {
				if !f.GetSystem() {
					raw, err := json.Marshal(f)
					if err != nil {
						return err
					}
					var field map[string]any
					if err := json.Unmarshal(raw, &field); err != nil {
						return err
					}
					field["type"] = f.Type()
					fields = append(fields, field)
				}
			}
			return e.JSON(http.StatusOK, map[string]any{"name": c.Name, "fields": fields})
		})
		actions := chi.NewRouter()
		actions.Post("/clear-completed", clearCompleted(e.App))
		e.Router.POST("/api/actions/{path...}", func(event *core.RequestEvent) error {
			// Make the PocketBase identity available to action handlers. The demo
			// is public; production routes must explicitly require and check it.
			req := event.Request.WithContext(context.WithValue(event.Request.Context(), authContextKey{}, event.Auth))
			http.StripPrefix("/api/actions", actions).ServeHTTP(event.Response, req)
			return nil
		})
		e.Router.GET("/api/actions-openapi.json", func(event *core.RequestEvent) error {
			return event.Blob(http.StatusOK, "application/json", swaggerJSON)
		})
		e.Router.GET("/{path...}", apis.Static(os.DirFS("dist"), true))
		return e.Next()
	})
	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

// clearCompleted removes finished todos.
// @Summary Clear completed todos
// @Description Deletes all completed todos in this public single-user demo.
// @Tags actions
// @Produce json
// @Success 200 {object} ClearCompletedResponse
// @Failure 500 {object} ActionError
// @Router /api/actions/clear-completed [post]
func clearCompleted(app core.App) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		count := 0
		err := app.RunInTransaction(func(tx core.App) error {
			records, err := tx.FindRecordsByFilter("todos", "done = true", "", 0, 0)
			if err != nil {
				return err
			}
			for _, record := range records {
				if err := tx.Delete(record); err != nil {
					return err
				}
				count++
			}
			return nil
		})
		w.Header().Set("Content-Type", "application/json")
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			_ = json.NewEncoder(w).Encode(ActionError{Message: "Could not clear completed tasks"})
			return
		}
		_ = json.NewEncoder(w).Encode(ClearCompletedResponse{Deleted: count})
	}
}

type ActionError struct {
	Message string `json:"message"`
}
