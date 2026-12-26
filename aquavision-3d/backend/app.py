"""AQUAVISION 3D — Flask Backend Entry Point."""
from flask import Flask, jsonify
from flask_cors import CORS

from config import CORS_ORIGINS, FLASK_DEBUG, FLASK_PORT
from routes.api import api_bp, seed_initial_readings


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(app, resources={r"/api/*": {"origins": CORS_ORIGINS}})
    app.register_blueprint(api_bp)

    @app.route("/", methods=["GET"])
    def index():
        return jsonify(
            {
                "name": "AQUAVISION 3D API",
                "version": "1.0.0",
                "docs": "/api/health",
            }
        )

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(500)
    def server_error(err):
        return jsonify({"error": "Internal server error", "details": str(err)}), 500

    seed_initial_readings()
    return app


app = create_app()

if __name__ == "__main__":
    print(f"Starting AQUAVISION 3D Backend on http://localhost:{FLASK_PORT}")
    app.run(host="0.0.0.0", port=FLASK_PORT, debug=FLASK_DEBUG)
